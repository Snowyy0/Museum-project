import { catalogue } from '@musea/shared/content';
import { wingForYear, WINGS } from '@musea/shared';
import { store, type Rarity, type SpinResult } from '../state/store';

/*
 * Visit operations, shaped like the proposed contract in docs/ARCHITECTURE.md:
 *   PUT  /api/visit/restorations/:id  → one token per exhibit per visit, replay-safe
 *   POST /api/visit/spins             → spends one token, replays a recorded operation ID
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

/** Eight segments: each wing twice, alternating. The curator can double one wing's weight. */
export const WHEEL_SEGMENTS = [0, 1, 2, 3, 0, 1, 2, 3].map((w) => WINGS[w].id);

export function segmentWeights (boostWing: string | null): number[]
{
    return WHEEL_SEGMENTS.map((w) => (w === boostWing ? 2 : 1));
}

function rarityFor (roll: number): Rarity
{
    if (roll < 0.1) return 'legendaire';
    if (roll < 0.35) return 'rare';
    return 'commune';
}

export const RARITY_ODDS: Record<Rarity, number> = { legendaire: 0.1, rare: 0.25, commune: 0.65 };

export function newOperationId (): string
{
    return typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `op-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function spinWheel (operationId: string, boostWing: string | null): Promise<SpinResult>
{
    return new Promise((resolve, reject) => {
        window.setTimeout(() => {
            const s = store.get();
            // Check for a recorded result before testing the balance: a retry replays it.
            const recorded = s.spins[operationId];
            if (recorded) { resolve(recorded); return; }
            if (s.balance < 1) { reject(new VisitError('INSUFFICIENT_TOKENS')); return; }

            const weights = segmentWeights(boostWing);
            const total = weights.reduce((a, b) => a + b, 0);
            let r = Math.random() * total;
            let segment = 0;
            while (r >= weights[segment]) { r -= weights[segment]; segment++; }
            const wingId = WHEEL_SEGMENTS[segment];
            const inWing = catalogue.exhibits.filter((e) => wingForYear(e.year)?.id === wingId);
            const owned = new Set(s.cards.map((c) => c.exhibitId));
            const fresh = inWing.filter((e) => !owned.has(e.id));
            const pool = fresh.length > 0 ? fresh : inWing;
            const exhibit = pool[Math.floor(Math.random() * pool.length)];
            const result: SpinResult = {
                operationId, segment, exhibitId: exhibit.id, rarity: rarityFor(Math.random()),
                duplicate: owned.has(exhibit.id), balance: s.balance - 1
            };
            store.set({
                balance: result.balance,
                spins: { ...s.spins, [operationId]: result },
                cards: [...s.cards, { exhibitId: exhibit.id, rarity: result.rarity, operationId }]
            });
            resolve(result);
        }, 250);
    });
}
