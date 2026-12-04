import { useEffect, useSyncExternalStore } from 'react';
import { catalogue } from '@musea/shared/content';
import type { WingId } from '@musea/shared';
import { store, type Rarity } from '../state/store';
import { parseSaved, readStorage, saveStorage, savedCount } from '../state/browserStorage';
import { observe, type Prefs, type Signal } from './rules/croupier';
import type { Skill, BluffRound } from './rules/bluff';
import { INSIDE_KINDS, type Bet, type InsideKind, type Settlement } from './rules/roulette';

// The casino's own state, kept apart from the museum store. The museum store holds what the
// server owns (balance, cards, restorations); this one holds the table: chips laid out but not yet
// played, the Croupier's beliefs and the bluff table. Settled standalone spins come from the visit.

export interface SpinResult {
    operationId: string;
    /** Winning pocket, 0–36. */
    number: number;
    /** Bets settled on this spin, recomputed from the server's number with the same rules. */
    settlement: Settlement;
    /** The memory revealed by the winning number (a surprise on the zero). */
    exhibitId: string;
    rarity: Rarity;
    duplicate: boolean;
    reason: 'pocket' | 'zero';
    /** Wing whose cards this spin completed (brelan d’aile), if any. */
    jackpot: WingId | null;
    balance: number;
    /** Simple chances held « en prison » by this zero, decided by the next spin. */
    prison: readonly Bet[];
}

export interface BluffOutcome { correct: boolean; saidTrue: boolean }

export interface CasinoState {
    /** Chips on the layout for the next spin. They leave the balance only when the ball is launched. */
    bets: readonly Bet[];
    /** Simple chances in prison after a zero (already paid for, held by the server). */
    prison: readonly Bet[];
    lastBets: readonly Bet[];
    history: readonly number[];
    chip: 1 | 5 | 10;
    kind: InsideKind;
    phase: 'jeux' | 'rien';
    message: string | null;
    spinning: boolean;
    result: SpinResult | null;
    error: string | null;
    /** A spin sent to the visit API without an answer yet: a retry reuses its ID and its chips. */
    pending: { id: string; bets: readonly Bet[]; pockets: readonly string[] } | null;
    /** Croupier AI: learnt tastes, bluff skill, plaques opened. */
    prefs: Prefs;
    skill: Skill;
    opened: readonly string[];
    jackpots: readonly WingId[];
    bluff: { won: number; lost: number; recent: readonly string[] };
    table: { round: BluffRound | null; staked: boolean; outcome: BluffOutcome | null; error: string | null };
}

const CASINO_STORAGE_KEY = 'musea:casino:v1';
const saved = parseSaved(readStorage(CASINO_STORAGE_KEY));
const chip = saved?.chip === 5 || saved?.chip === 10 ? saved.chip : 1;
const kind = INSIDE_KINDS.find((item) => item === saved?.kind) ?? 'plein';

const initial: CasinoState = {
    bets: [], prison: [], lastBets: [], history: [], chip, kind, phase: 'jeux',
    message: null, spinning: false, result: null, error: null, pending: null,
    prefs: {}, skill: {}, opened: [], jackpots: [],
    bluff: { won: savedCount(saved?.won) ? saved.won : 0, lost: savedCount(saved?.lost) ? saved.lost : 0, recent: [] },
    table: { round: null, staked: false, outcome: null, error: null }
};

let state = initial;
const listeners = new Set<() => void>();

export const casino = {
    get: (): CasinoState => state,
    set (patch: Partial<CasinoState> | ((s: CasinoState) => Partial<CasinoState>)): void
    {
        const previous = state;
        state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
        const { chip, kind, bluff } = state;
        if (chip !== previous.chip || kind !== previous.kind || bluff.won !== previous.bluff.won || bluff.lost !== previous.bluff.lost)
            saveStorage(CASINO_STORAGE_KEY, { chip, kind, won: bluff.won, lost: bluff.lost });
        listeners.forEach((l) => l());
    },
    subscribe (listener: () => void): () => void
    {
        listeners.add(listener);
        return () => listeners.delete(listener);
    },
    /** Tests only: start a fresh table. */
    reset (): void
    {
        state = initial;
        listeners.forEach((l) => l());
    }
};

export function useCasino<T> (select: (s: CasinoState) => T): T
{
    const snapshot = (): T => select(casino.get());
    return useSyncExternalStore(casino.subscribe, snapshot, snapshot);
}

/** Tokens on the layout for the next spin. */
export function staked (bets: readonly Bet[] = casino.get().bets): number
{
    return bets.reduce((a, b) => a + b.stake, 0);
}

/** Tokens the visitor can still lay out: the server balance minus the chips already on the layout. */
export function available (): number
{
    return Math.max(0, store.get().balance - staked());
}

// ---- Croupier signals: what the visitor does in the museum teaches the preference model.

export function signal (exhibitId: string, s: Signal): void
{
    const exhibit = catalogue.byId.get(exhibitId);
    if (!exhibit) return;
    casino.set((st) => ({
        prefs: observe(st.prefs, exhibit, s),
        opened: s === 'open' && !st.opened.includes(exhibitId) ? [...st.opened, exhibitId] : st.opened
    }));
}

export function forgetTastes (): void
{
    casino.set({ prefs: {}, skill: {} });
}

// A restoration is the strongest signal: watch the server-owned list rather than the button.
let knownRestored = store.get().restored;
let knownRoulette = store.get().localRoulette;
store.subscribe(() => {
    const { restored, localRoulette } = store.get();
    if (localRoulette !== knownRoulette)
    {
        knownRoulette = localRoulette;
        casino.set(localRoulette);
    }
    if (restored === knownRestored) return;
    const fresh = restored.filter((id) => !knownRestored.includes(id));
    knownRestored = restored;
    fresh.forEach((id) => signal(id, 'restore'));
});

/**
 * Reading a plaque: opening it counts, reading it for 15 s counts more, closing it within 4 s
 * counts against. Call with the open exhibit's ID, or null when no plaque is open.
 */
export function useCasinoReading (exhibitId: string | null | undefined): void
{
    useEffect(() => {
        if (!exhibitId) return;
        signal(exhibitId, 'open');
        const opened = performance.now();
        return () => {
            const seconds = (performance.now() - opened) / 1000;
            if (seconds >= 15) signal(exhibitId, 'read');
            else if (seconds < 4) signal(exhibitId, 'quick-close');
        };
    }, [exhibitId]);
}
