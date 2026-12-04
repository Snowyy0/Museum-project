import { catalogue } from '@musea/shared/content';
import { wingForYear } from '@musea/shared';
import { pocketMap, type PocketMap } from '../ai/croupier.ts';
import { settle, drawNumber } from '../ai/roulette.ts';
import { store, type Rarity, type SpinResult } from '../state/store';

/*
 * Visit operations, shaped like the proposed contract in docs/ARCHITECTURE.md:
 *   PUT  /api/visit/restorations/:id  → one token per exhibit per visit, replay-safe
 *   POST /api/visit/spins             → settles the chips on the layout, replays a recorded operation ID
 *   (proposed) POST /api/visit/bluffs → settles a « Vrai ou Bluff ? » stake once per round ID
 * STAND-IN: R2 owns the real server. Until it lands, this module applies the same rules in memory
 * so the browser flow can be built and tested. It must be swapped for fetch calls, after which the
 * server, not the browser, decides the balance.
 */

export class VisitError extends Error
{
    constructor (public code: 'UNKNOWN_EXHIBIT' | 'INSUFFICIENT_TOKENS' | 'NETWORK')
    {
        super(code);
    }
}

export interface RestoreResult {
    restored: readonly string[];
    balance: number;
    newlyAwarded: boolean;
}

const inFlight = new Map<string, Promise<RestoreResult>>();

export function restoreExhibit (exhibitId: string): Promise<RestoreResult>
{
    if (!catalogue.byId.has(exhibitId)) return Promise.reject(new VisitError('UNKNOWN_EXHIBIT'));
    // Concurrent requests for the same exhibit share one operation: one token in total.
    const pending = inFlight.get(exhibitId);
    if (pending) return pending.then((r) => ({ ...r, newlyAwarded: false }));

    const op = new Promise<RestoreResult>((resolve) => {
        window.setTimeout(() => {
            const s = store.get();
            if (s.restored.includes(exhibitId))
            {
                resolve({ restored: s.restored, balance: s.balance, newlyAwarded: false });
                return;
            }
            const restored = [...s.restored, exhibitId];
            const balance = s.balance + 1;
            store.set({ restored, balance });
            resolve({ restored, balance, newlyAwarded: true });
        }, 350);
    }).finally(() => inFlight.delete(exhibitId));
    inFlight.set(exhibitId, op);
    return op;
}

export const RARITY_ODDS: Record<Rarity, number> = { legendaire: 0.1, rare: 0.25, commune: 0.65 };
/** Bonus token for completing a wing's set of cards (brelan d’aile). Inside the fiction only. */
export const JACKPOT_BONUS = 1;

function rarityFor (roll: number): Rarity
{
    if (roll < RARITY_ODDS.legendaire) return 'legendaire';
    if (roll < RARITY_ODDS.legendaire + RARITY_ODDS.rare) return 'rare';
    return 'commune';
}

/** Which memory each number reveals right now (the Croupier's personalisation). */
export function currentPocketMap (): PocketMap
{
    const s = store.get();
    return pocketMap(catalogue, s.prefs, new Set(s.cards.map((c) => c.exhibitId)), s.boostWing);
}

export function newOperationId (): string
{
    return typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `op-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Launch the ball. Bets are the chips already on the layout (taken from the balance when placed).
 * A uniform draw picks the pocket; bets are settled at real French payouts; simple chances hit by
 * the zero stay on the layout « en prison ». The winning number also reveals a memory card.
 */
export function spinWheel (operationId: string): Promise<SpinResult>
{
    return new Promise((resolve, reject) => {
        window.setTimeout(() => {
            const s = store.get();
            const recorded = s.spins[operationId];
            if (recorded) { resolve(recorded); return; }
            const bets = s.roulette.bets;
            if (bets.length === 0) { reject(new VisitError('INSUFFICIENT_TOKENS')); return; }

            const number = drawNumber();
            const settlement = settle(bets, number);
            const map = currentPocketMap();
            const exhibitId = number === 0 ? catalogue.exhibits[Math.floor(Math.random() * catalogue.exhibits.length)].id : map.byNumber[number];
            const owned = new Set(s.cards.map((c) => c.exhibitId));
            const duplicate = owned.has(exhibitId);
            owned.add(exhibitId);
            const wing = wingForYear(catalogue.byId.get(exhibitId)!.year)!.id;
            const inWing = catalogue.exhibits.filter((e) => wingForYear(e.year)?.id === wing);
            const jackpot = !s.jackpots.includes(wing) && inWing.every((e) => owned.has(e.id)) ? wing : null;
            const balance = s.balance + settlement.returned + (jackpot ? JACKPOT_BONUS : 0);
            const result: SpinResult = {
                operationId, number, settlement, exhibitId, rarity: rarityFor(Math.random()), duplicate,
                reason: number === 0 ? 'zero' : 'pocket', jackpot, balance
            };
            store.set({
                balance,
                spins: { ...s.spins, [operationId]: result },
                cards: [...s.cards, { exhibitId, rarity: result.rarity, operationId }],
                jackpots: jackpot ? [...s.jackpots, jackpot] : s.jackpots,
                roulette: {
                    ...s.roulette,
                    bets: settlement.prison,
                    lastBets: bets.filter((b) => !b.prison),
                    history: [number, ...s.roulette.history].slice(0, 12)
                }
            });
            resolve(result);
        }, 250);
    });
}

const settledBets = new Map<string, { correct: boolean; balance: number }>();

/** Settle a « Vrai ou Bluff ? » answer. A 1-token stake wins +1 or loses 1. Replays by round ID. */
export function settleBluff (roundId: string, correct: boolean, staked: boolean): Promise<{ correct: boolean; balance: number }>
{
    return new Promise((resolve, reject) => {
        const done = settledBets.get(roundId);
        if (done) { resolve(done); return; }
        const s = store.get();
        if (staked && s.balance < 1) { reject(new VisitError('INSUFFICIENT_TOKENS')); return; }
        const balance = staked ? s.balance + (correct ? 1 : -1) : s.balance;
        const r = { correct, balance };
        settledBets.set(roundId, r);
        store.set({ balance, bluff: { won: s.bluff.won + (correct ? 1 : 0), lost: s.bluff.lost + (correct ? 0 : 1), recent: s.bluff.recent } });
        resolve(r);
    });
}
