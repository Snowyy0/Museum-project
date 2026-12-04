import { catalogue } from '@musea/shared/content';
import { wingForYear } from '@musea/shared';
import { wingOdds, drawWing, pickCard, type WingOdds } from '../ai/croupier.ts';
import { store, type Rarity, type SpinResult } from '../state/store';

/*
 * Visit operations, shaped like the proposed contract in docs/ARCHITECTURE.md:
 *   PUT  /api/visit/restorations/:id  → one token per exhibit per visit, replay-safe
 *   POST /api/visit/spins             → spends one token, replays a recorded operation ID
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

/** The odds the wheel is drawn with right now: the Croupier's model plus the curator's boost. */
export function currentOdds (): WingOdds[]
{
    const s = store.get();
    return wingOdds(catalogue, s.prefs, new Set(s.cards.map((c) => c.exhibitId)), s.boostWing);
}

export function newOperationId (): string
{
    return typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `op-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function spinWheel (operationId: string): Promise<SpinResult>
{
    return new Promise((resolve, reject) => {
        window.setTimeout(() => {
            const s = store.get();
            // Check for a recorded result before testing the balance: a retry replays it.
            const recorded = s.spins[operationId];
            if (recorded) { resolve(recorded); return; }
            if (s.balance < 1) { reject(new VisitError('INSUFFICIENT_TOKENS')); return; }

            const odds = currentOdds();
            const { wingId, angle } = drawWing(odds, Math.random);
            const owned = new Set(s.cards.map((c) => c.exhibitId));
            const { exhibit, reason } = pickCard(catalogue, s.prefs, owned, wingId, Math.random);
            owned.add(exhibit.id);
            const inWing = catalogue.exhibits.filter((e) => wingForYear(e.year)?.id === wingId);
            const jackpot = !s.jackpots.includes(wingId) && inWing.every((e) => owned.has(e.id)) ? wingId : null;
            const balance = s.balance - 1 + (jackpot ? JACKPOT_BONUS : 0);
            const result: SpinResult = {
                operationId, wingId, angle, odds: odds.map((o) => ({ wingId: o.wingId, p: o.p })),
                exhibitId: exhibit.id, rarity: rarityFor(Math.random()), duplicate: reason === 'duplicate', reason, jackpot, balance
            };
            store.set({
                balance,
                spins: { ...s.spins, [operationId]: result },
                cards: [...s.cards, { exhibitId: exhibit.id, rarity: result.rarity, operationId }],
                jackpots: jackpot ? [...s.jackpots, jackpot] : s.jackpots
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
