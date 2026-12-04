import { catalogue } from '@musea/shared/content';
import { isWingId } from '@musea/shared';
import { store, emptyLocalRoulette, type Card, type LocalRoulette, type Rarity, type State } from '../state/store';
import { parseSaved, readStorage, saveStorage, savedCount } from '../state/browserStorage';
import { betFromKey, isSimpleChance, POCKETS } from '../casino/rules/roulette';

/*
 * Visit operations, shaped like the proposed contract in docs/ARCHITECTURE.md:
 *   PUT  /api/visit/restorations/:id  → one token per exhibit per visit, replay-safe
 * The roulette's spins and bluffs live in the casino module (src/casino/api.ts), on the same
 * transport and the same ordered queue, through the helpers exported at the end of this file.
 * The server owns real visits. The standalone transport stores its own visit in the browser.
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
            saveLocalVisit({ restored, balance });
            resolve({ restored, balance, newlyAwarded: true });
        }, 350);
    });
}

export function newOperationId (): string
{
    return typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `op-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

type Snapshot = Pick<State, 'restored' | 'balance' | 'cards'>;
type LocalSnapshot = Snapshot & Pick<State, 'localRoulette'>;
const LOCAL_VISIT_KEY = 'musea:visit:v1';
let localRevision: string | null = null;

function readRoulette (value: unknown): LocalRoulette
{
    if (!value || typeof value !== 'object') return emptyLocalRoulette;
    const { prison, jackpots, history } = value as Record<string, unknown>;
    return {
        prison: Array.isArray(prison) ? prison.flatMap((stake) => {
            if (typeof stake?.key !== 'string' || !savedCount(stake.stake) || stake.stake === 0) return [];
            const bet = betFromKey(stake.key);
            return bet && isSimpleChance(bet.kind) ? [{ ...bet, stake: stake.stake, prison: true }] : [];
        }) : [],
        jackpots: Array.isArray(jackpots) ? [...new Set(jackpots.filter(isWingId))] : [],
        history: Array.isArray(history) ? history.filter((n) => savedCount(n) && n < POCKETS).slice(0, 12) : []
    };
}

function syncLocalVisit (): void
{
    const revision = readStorage(LOCAL_VISIT_KEY);
    if (revision === undefined || revision === localRevision) return;
    localRevision = revision;
    const saved = parseSaved(revision);
    try
    {
        if (saved) store.set({ ...asSnapshot(saved), localRoulette: readRoulette(saved.localRoulette) });
        else if (revision === null) store.set({ restored: [], balance: 0, cards: [], localRoulette: emptyLocalRoulette });
    }
    catch { /* An invalid old value can be replaced by the next successful operation. */ }
}

/** Write the standalone balance, cards and roulette obligations together. */
export function saveLocalVisit (patch: Partial<LocalSnapshot>): void
{
    const { restored, balance, cards, localRoulette } = store.get();
    const revision = saveStorage(LOCAL_VISIT_KEY, { restored, balance, cards, localRoulette, ...patch });
    if (revision !== undefined) localRevision = revision;
    store.set(patch);
}

type Transport = {
    restore: (exhibitId: string) => Promise<RestoreResult>;
};

const mock: Transport = { restore: restoreInMemory };
export const usesMockVisit = import.meta.env.VITE_USE_MOCK_API === 'true';
let transport: Transport = usesMockVisit ? mock : { restore: restoreOverHttp };
let hydration: Promise<void> | undefined;
let writes: Promise<unknown> = Promise.resolve();

function afterHydration<T> (operation: () => Promise<T>): Promise<T>
{
    // Apply authoritative responses in request order, even when controls are used concurrently.
    const result = writes.then(fetchVisit).then(() => {
        if (!isMemoryVisit()) return operation();
        const run = (): Promise<T> => { syncLocalVisit(); return operation(); };
        // Serialise same-origin tabs as well as operations queued in this tab.
        return typeof navigator !== 'undefined' && navigator.locks ? navigator.locks.request(LOCAL_VISIT_KEY, run) : run();
    });
    writes = result.catch(() => {});
    return result;
}

export async function request (url: string, init?: RequestInit): Promise<Response>
{
    try { return await fetch(url, { ...init, credentials: 'same-origin', signal: AbortSignal.timeout(5000) }); }
    catch { throw new VisitError('NETWORK'); }
}

export function asRecord (value: unknown): Record<string, unknown>
{
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new VisitError('NETWORK');
    return value as Record<string, unknown>;
}

export function asBalance (value: unknown): number
{
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new VisitError('NETWORK');
    return value;
}

function isRarity (value: unknown): value is Rarity
{
    return value === 'commune' || value === 'rare' || value === 'legendaire';
}

export function asCard (value: unknown): Card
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

export async function fetchSnapshot (): Promise<void>
{
    const response = await request('/api/visit');
    if (!response.ok) throw new VisitError('NETWORK');
    store.set(asSnapshot(await response.json()));
}

export function fetchVisit (): Promise<void>
{
    hydration ??= (async () => {
        if (usesMockVisit) { syncLocalVisit(); return; }
        try
        {
            const response = await request('/api/visit');
            const isStaticSite = response.status === 404 || response.status === 405
                || (response.ok && response.headers.get('content-type')?.includes('text/html'));
            if (isStaticSite && import.meta.env.VITE_USE_MOCK_API !== 'false')
            {
                transport = mock;
                syncLocalVisit();
                return;
            }
            if (response.ok) store.set(asSnapshot(await response.json()));
        }
        catch { /* The catalogue remains readable and future server operations can retry. */ }
    })();
    return hydration;
}

export async function responseBody (response: Response): Promise<unknown>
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

/** Run a visit operation after hydration, in request order (used by the casino module). */
export function visitOperation<T> (operation: () => Promise<T>): Promise<T>
{
    return afterHydration(operation);
}

/** True when this visit runs on the in-memory stand-in (static hosting or VITE_USE_MOCK_API). */
export function isMemoryVisit (): boolean
{
    return transport === mock;
}

if (typeof window !== 'undefined') window.addEventListener('storage', (event) => {
    if (isMemoryVisit() && (event.key === LOCAL_VISIT_KEY || event.key === null)) syncLocalVisit();
});
