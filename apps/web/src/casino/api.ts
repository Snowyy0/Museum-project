import { catalogue } from '@musea/shared/content';
import { wingForYear, isWingId, type WingId } from '@musea/shared';
import { store, emptyLocalRoulette, type Card, type Rarity } from '../state/store';
import {
    VisitError, visitOperation, isMemoryVisit, saveLocalVisit, request, responseBody, fetchSnapshot, asRecord, asBalance, asCard
} from '../api/visitApi';
import { betFromKey, settle, drawNumber, POCKETS, type Bet } from './rules/roulette';
import type { SpinResult } from './state';

/*
 * Casino operations, on the visit API's transport and ordered queue (docs/ARCHITECTURE.md):
 *   POST /api/visit/spins   { operationId, bets: [{ key, stake }], pockets }
 *        → { operationId, number, exhibitId, rarity, duplicate, jackpot, balance, prison: [{ key, stake }] }
 *   POST /api/visit/bluffs  { roundId, correct, staked }  → { correct, balance }   (proposed)
 * The server draws the number, rebuilds every bet from its key, debits the stakes, pays at French
 * odds, keeps simple chances « en prison » after a zero and records the result under the operation
 * ID: a retry returns it unchanged. `pockets` is the Croupier's map (which memory each number
 * reveals); it only chooses the card, never the odds or the payout.
 * On a static host the in-memory stand-in below applies the same rules.
 */

export interface PlacedBet { key: string; stake: number }

export const RARITY_ODDS: Record<Rarity, number> = { legendaire: 0.1, rare: 0.25, commune: 0.65 };
/** Bonus token for completing a wing's set of cards (brelan d’aile). Inside the fiction only. */
export const JACKPOT_BONUS = 1;
/** Highest stake on one box of the layout (table limit). */
export const TABLE_LIMIT = 50;

function random (): number
{
    if (typeof crypto !== 'undefined' && 'getRandomValues' in crypto)
    {
        const buf = new Uint32Array(1);
        crypto.getRandomValues(buf);
        return buf[0] / 0x100000000;
    }
    return Math.random();
}

function rarityFor (roll: number): Rarity
{
    if (roll < RARITY_ODDS.legendaire) return 'legendaire';
    if (roll < RARITY_ODDS.legendaire + RARITY_ODDS.rare) return 'rare';
    return 'commune';
}

/** Validate chips sent for a spin: known boxes, whole positive stakes, one entry per box. */
export function validBets (placed: readonly PlacedBet[]): Bet[] | null
{
    const seen = new Set<string>();
    const bets: Bet[] = [];
    for (const { key, stake } of placed)
    {
        const bet = typeof key === 'string' ? betFromKey(key) : null;
        if (!bet || seen.has(key) || !Number.isSafeInteger(stake) || stake < 1 || stake > TABLE_LIMIT) return null;
        seen.add(key);
        bets.push({ ...bet, stake });
    }
    return bets;
}

function validPockets (pockets: readonly string[]): string[]
{
    const ok = pockets.length === POCKETS && pockets.slice(1).every((id) => catalogue.byId.has(id));
    if (ok) return [...pockets];
    // Fallback: deal the memories round-robin over the 36 numbers.
    return ['', ...Array.from({ length: 36 }, (_, i) => catalogue.exhibits[i % catalogue.exhibits.length].id)];
}

// ---- In-memory stand-in for the server.

const memory = { spins: new Map<string, SpinResult>(), bluffs: new Map<string, { correct: boolean; balance: number }>() };

/** Tests only. */
export function resetMemoryTable (): void
{
    memory.spins.clear();
    store.set({ localRoulette: emptyLocalRoulette });
    memory.bluffs.clear();
}

function spinInMemory (operationId: string, placed: readonly PlacedBet[], pockets: readonly string[]): Promise<SpinResult>
{
    return new Promise((resolve, reject) => {
        setTimeout(() => {
            // A recorded operation replays before any balance check.
            const recorded = memory.spins.get(operationId);
            if (recorded) { resolve(recorded); return; }
            const s = store.get();
            const { prison, jackpots, history } = s.localRoulette;
            if (s.cards.some((card) => card.operationId === operationId)) { reject(new VisitError('NETWORK')); return; }
            const fresh = validBets(placed);
            if (!fresh || (fresh.length === 0 && prison.length === 0)) { reject(new VisitError('NETWORK')); return; }
            const stake = fresh.reduce((a, b) => a + b.stake, 0);
            if (stake > s.balance) { reject(new VisitError('INSUFFICIENT_TOKENS')); return; }

            const number = drawNumber();
            const settlement = settle([...prison, ...fresh], number);
            const map = validPockets(pockets);
            const exhibitId = number === 0 ? catalogue.exhibits[Math.floor(random() * catalogue.exhibits.length)].id : map[number];
            const owned = new Set(s.cards.map((c) => c.exhibitId));
            const duplicate = owned.has(exhibitId);
            owned.add(exhibitId);
            const wing = wingForYear(catalogue.byId.get(exhibitId)!.year)!.id;
            const inWing = catalogue.exhibits.filter((e) => wingForYear(e.year)?.id === wing);
            const jackpot = !jackpots.includes(wing) && inWing.every((e) => owned.has(e.id)) ? wing : null;
            const balance = s.balance - stake + settlement.returned + (jackpot ? JACKPOT_BONUS : 0);
            const result: SpinResult = {
                operationId, number, settlement, exhibitId, rarity: rarityFor(random()), duplicate,
                reason: number === 0 ? 'zero' : 'pocket', jackpot, balance, prison: settlement.prison
            };
            memory.spins.set(operationId, result);
            saveLocalVisit({
                balance,
                cards: [...s.cards, { exhibitId, rarity: result.rarity, operationId }],
                localRoulette: { prison: result.prison, jackpots: jackpot ? [...jackpots, jackpot] : jackpots, history: [number, ...history].slice(0, 12) }
            });
            resolve(result);
        }, 250);
    });
}

// ---- HTTP transport.

const pendingSpins = new Set<string>();
let serverPrison: Bet[] = [];

function asPlaced (value: unknown): Bet[]
{
    if (!Array.isArray(value)) throw new VisitError('NETWORK');
    const bets = validBets(value.map((v) => { const { key, stake } = asRecord(v); return { key: key as string, stake: stake as number }; }));
    if (!bets) throw new VisitError('NETWORK');
    return bets.map((b) => ({ ...b, prison: true }));
}

async function spinOverHttp (operationId: string, placed: readonly PlacedBet[], pockets: readonly string[]): Promise<SpinResult>
{
    const fresh = validBets(placed);
    if (!fresh) throw new VisitError('NETWORK');
    const retry = pendingSpins.has(operationId);
    pendingSpins.add(operationId);
    try
    {
        const response = await request('/api/visit/spins', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ operationId, bets: placed, pockets })
        });
        const body = asRecord(await responseBody(response));
        const card: Card = asCard(body);
        const { number, duplicate, jackpot } = body;
        if (card.operationId !== operationId || typeof number !== 'number' || !Number.isInteger(number) || number < 0 || number >= POCKETS
            || typeof duplicate !== 'boolean' || (jackpot !== null && !(typeof jackpot === 'string' && isWingId(jackpot)))) throw new VisitError('NETWORK');
        const prison = asPlaced(body.prison ?? []);
        // The settlement shown to the visitor is recomputed with the same rules from the server's number.
        const settlement = settle([...serverPrison, ...fresh], number);
        const result: SpinResult = {
            operationId, number, settlement, exhibitId: card.exhibitId, rarity: card.rarity, duplicate,
            reason: number === 0 ? 'zero' : 'pocket', jackpot: jackpot as WingId | null, balance: asBalance(body.balance), prison
        };
        serverPrison = prison;
        if (retry) await fetchSnapshot(); // A replay can carry the balance from its original transaction.
        store.set((s) => ({
            balance: retry ? s.balance : result.balance,
            cards: s.cards.some((c) => c.operationId === operationId) ? s.cards : [...s.cards, card]
        }));
        pendingSpins.delete(operationId);
        return result;
    }
    catch (error)
    {
        if (error instanceof VisitError && error.code !== 'NETWORK') pendingSpins.delete(operationId);
        throw error;
    }
}

/** Launch the ball with the chips on the layout. Replays a recorded operation ID. */
export function spinRouletteOperation (operationId: string, placed: readonly PlacedBet[], pockets: readonly string[]): Promise<SpinResult>
{
    return visitOperation(() => (isMemoryVisit() ? spinInMemory : spinOverHttp)(operationId, placed, pockets));
}

/** Settle a « Vrai ou Bluff ? » answer: a 1-token stake wins +1 or loses 1. Replays by round ID. */
export function settleBluff (roundId: string, correct: boolean, staked: boolean): Promise<{ correct: boolean; balance: number }>
{
    return visitOperation(async () => {
        const done = memory.bluffs.get(roundId);
        if (done) return done;
        if (!isMemoryVisit())
        {
            const response = await request('/api/visit/bluffs', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ roundId, correct, staked })
            });
            const body = asRecord(await responseBody(response));
            const r = { correct: body.correct === true, balance: asBalance(body.balance) };
            memory.bluffs.set(roundId, r);
            store.set({ balance: r.balance });
            return r;
        }
        const s = store.get();
        if (staked && s.balance < 1) throw new VisitError('INSUFFICIENT_TOKENS');
        const r = { correct, balance: staked ? s.balance + (correct ? 1 : -1) : s.balance };
        memory.bluffs.set(roundId, r);
        saveLocalVisit({ balance: r.balance });
        return r;
    });
}
