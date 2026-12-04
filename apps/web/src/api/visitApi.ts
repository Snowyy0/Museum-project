import { catalogue } from '@musea/shared/content';
import { wingForYear, WINGS, isWingId } from '@musea/shared';
import { store, type Card, type Rarity, type SpinResult, type State } from '../state/store';

/*
 * Visit operations, shaped like the proposed contract in docs/ARCHITECTURE.md:
 *   PUT  /api/visit/restorations/:id  → one token per exhibit per visit, replay-safe
 *   POST /api/visit/spins             → spends one token, replays a recorded operation ID
 * The server owns real visits. The in-memory transport supports the standalone demo.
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

    const op = afterHydration(() => transport.restore(exhibitId)).finally(() => inFlight.delete(exhibitId));
    inFlight.set(exhibitId, op);
    return op;
}

function restoreInMemory (exhibitId: string): Promise<RestoreResult>
{
    return new Promise<RestoreResult>((resolve) => {
        setTimeout(() => {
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
    });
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
    return afterHydration(() => transport.spin(operationId, boostWing));
}

function spinInMemory (operationId: string, boostWing: string | null): Promise<SpinResult>
{
    return new Promise((resolve, reject) => {
        setTimeout(() => {
            const s = store.get();
            // Check for a recorded result before testing the balance: a retry replays it.
            const recorded = Object.prototype.hasOwnProperty.call(s.spins, operationId) ? s.spins[operationId] : undefined;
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
            const exhibit = pool[Math.floor(Math.random() * pool.length)] ?? catalogue.exhibits[0];
            if (!exhibit) { reject(new VisitError('UNKNOWN_EXHIBIT')); return; }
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

type Snapshot = Pick<State, 'restored' | 'balance' | 'cards'>;
type Transport = {
    restore: (exhibitId: string) => Promise<RestoreResult>;
    spin: (operationId: string, boostWing: string | null) => Promise<SpinResult>;
};

const mock: Transport = { restore: restoreInMemory, spin: spinInMemory };
export const usesMockVisit = import.meta.env.VITE_USE_MOCK_API === 'true';
let transport: Transport = usesMockVisit ? mock : { restore: restoreOverHttp, spin: spinOverHttp };
let hydration: Promise<void> | undefined;
let writes: Promise<unknown> = Promise.resolve();

function afterHydration<T> (operation: () => Promise<T>): Promise<T>
{
    // Apply authoritative responses in request order, even when controls are used concurrently.
    const result = writes.then(fetchVisit).then(operation);
    writes = result.catch(() => {});
    return result;
}

async function request (url: string, init?: RequestInit): Promise<Response>
{
    try { return await fetch(url, { ...init, credentials: 'same-origin', signal: AbortSignal.timeout(5000) }); }
    catch { throw new VisitError('NETWORK'); }
}

function asRecord (value: unknown): Record<string, unknown>
{
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new VisitError('NETWORK');
    return value as Record<string, unknown>;
}

function asBalance (value: unknown): number
{
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new VisitError('NETWORK');
    return value;
}

function isRarity (value: unknown): value is Rarity
{
    return value === 'commune' || value === 'rare' || value === 'legendaire';
}

function asCard (value: unknown): Card
{
    const { exhibitId, rarity, operationId } = asRecord(value);
    if (typeof exhibitId !== 'string' || !isRarity(rarity) || typeof operationId !== 'string') throw new VisitError('NETWORK');
    return { exhibitId, rarity, operationId };
}

function asRestored (value: unknown): string[]
{
    if (!Array.isArray(value) || !value.every((id): id is string => typeof id === 'string')) throw new VisitError('NETWORK');
    return [...new Set(value)];
}

function asSnapshot (value: unknown): Snapshot
{
    const { restored, balance, cards } = asRecord(value);
    if (!Array.isArray(cards)) throw new VisitError('NETWORK');
    return { restored: asRestored(restored), balance: asBalance(balance), cards: cards.map(asCard) };
}

async function fetchSnapshot (): Promise<void>
{
    const response = await request('/api/visit');
    if (!response.ok) throw new VisitError('NETWORK');
    store.set(asSnapshot(await response.json()));
}

export function fetchVisit (): Promise<void>
{
    hydration ??= (async () => {
        if (usesMockVisit) return;
        try
        {
            const response = await request('/api/visit');
            const isStaticSite = response.status === 404 || response.status === 405
                || (response.ok && response.headers.get('content-type')?.includes('text/html'));
            if (isStaticSite && import.meta.env.VITE_USE_MOCK_API !== 'false') { transport = mock; return; }
            if (response.ok) store.set(asSnapshot(await response.json()));
        }
        catch { /* The catalogue remains readable and future server operations can retry. */ }
    })();
    return hydration;
}

async function responseBody (response: Response): Promise<unknown>
{
    if (response.status === 404) throw new VisitError('UNKNOWN_EXHIBIT');
    const value: unknown = await response.json().catch(() => undefined);
    if (response.ok) return value;
    if (response.status === 409 && asRecord(asRecord(value).error).code === 'INSUFFICIENT_TOKENS')
        throw new VisitError('INSUFFICIENT_TOKENS');
    throw new VisitError('NETWORK');
}

async function restoreOverHttp (exhibitId: string): Promise<RestoreResult>
{
    const response = await request('/api/visit/restorations/' + encodeURIComponent(exhibitId), { method: 'PUT' });
    const { restored, balance, newlyAwarded } = asRecord(await responseBody(response));
    if (typeof newlyAwarded !== 'boolean') throw new VisitError('NETWORK');
    const ids = asRestored(restored);
    if (!ids.includes(exhibitId)) throw new VisitError('NETWORK');
    const result = { restored: ids, balance: asBalance(balance), newlyAwarded };
    store.set({ restored: result.restored, balance: result.balance });
    return result;
}

const pendingSpins = new Set<string>();

async function spinOverHttp (operationId: string, boostWing: string | null): Promise<SpinResult>
{
    const recorded = Object.prototype.hasOwnProperty.call(store.get().spins, operationId)
        ? store.get().spins[operationId] : undefined;
    if (recorded) return recorded;
    const retry = pendingSpins.has(operationId);
    pendingSpins.add(operationId);
    try
    {
        const response = await request('/api/visit/spins', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ operationId, ...(boostWing && isWingId(boostWing) ? { boostWing } : {}) })
        });
        const body = asRecord(await responseBody(response));
        const card = asCard(body);
        const { segment, duplicate } = body;
        if (card.operationId !== operationId || typeof segment !== 'number' || !Number.isInteger(segment)
            || segment < 0 || segment >= WHEEL_SEGMENTS.length || typeof duplicate !== 'boolean') throw new VisitError('NETWORK');
        const result = { ...card, segment, duplicate, balance: asBalance(body.balance) };
        if (retry) await fetchSnapshot(); // A replay can carry the balance from its original transaction.
        store.set((s) => ({
            balance: retry ? s.balance : result.balance,
            spins: { ...s.spins, [operationId]: result },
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
