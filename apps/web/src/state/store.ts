import { useSyncExternalStore } from 'react';
import type { Prefs } from '../ai/croupier.ts';
import type { Skill, BluffRound } from '../ai/bluff.ts';
import type { WingId } from '@musea/shared';

// In-memory visit state. Nothing is written to cookies or browser storage (see R5's register):
// a reload starts a fresh visit until R2's server-side visit API replaces this stand-in.

export type Rarity = 'commune' | 'rare' | 'legendaire';

export interface Card {
    exhibitId: string;
    rarity: Rarity;
    operationId: string;
}

export interface SpinResult {
    operationId: string;
    wingId: WingId;
    /** Landing angle in degrees clockwise from the pointer, on the wheel drawn from `odds`. */
    angle: number;
    odds: ReadonlyArray<{ wingId: WingId; p: number }>;
    exhibitId: string;
    rarity: Rarity;
    duplicate: boolean;
    reason: 'match' | 'surprise' | 'duplicate';
    /** Wing whose three cards this spin completed (brelan d’aile), if any. */
    jackpot: WingId | null;
    balance: number;
}

export type Avatar = 'voyageur' | 'pique' | 'coeur' | 'carreau' | 'trefle';

export interface Settings {
    reducedEffects: boolean;
    highContrast: boolean;
    textScale: 1 | 1.25 | 1.5;
    sound: boolean;
    guideEnabled: boolean;
    avatar: Avatar;
}

export interface GuideAction {
    label: string;
    href?: string;
    command?: string;
}

export interface GuideMessage {
    id: string;
    text: string;
    action?: GuideAction;
    /** Monotonic counter so the same message can be shown again and re-announced. */
    seq: number;
}

export interface TourState {
    id: string;
    index: number;
}

export interface State {
    restored: readonly string[];
    balance: number;
    cards: readonly Card[];
    spins: Readonly<Record<string, SpinResult>>;
    settings: Settings;
    guide: { message: GuideMessage | null; seen: readonly string[] };
    tour: TourState | null;
    /** The place the player stands next to in the scene, for highlighting its HTML twin. */
    nearPlace: string | null;
    /** Year selected at the wing terminal, or null for every year. */
    yearFilter: number | null;
    announcement: { text: string; seq: number };
    visitedWings: readonly string[];
    /** Wing the curator recommended: its wheel segments count double. */
    boostWing: string | null;
    /** Croupier AI: learnt tastes and bluff skill. In memory only. */
    prefs: Prefs;
    skill: Skill;
    opened: readonly string[];
    jackpots: readonly string[];
    bluff: { won: number; lost: number; recent: readonly string[] };
    /** The « Vrai ou Bluff ? » table: current round, stake and last outcome. */
    table: { round: BluffRound | null; staked: boolean; outcome: { correct: boolean; saidTrue: boolean } | null; error: string | null };
}

const prefersReduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const prefersContrast = typeof matchMedia === 'function' && matchMedia('(prefers-contrast: more)').matches;

let state: State = {
    restored: [],
    balance: 0,
    cards: [],
    spins: {},
    settings: { reducedEffects: prefersReduced, highContrast: prefersContrast, textScale: 1, sound: false, guideEnabled: true, avatar: 'voyageur' },
    guide: { message: null, seen: [] },
    tour: null,
    nearPlace: null,
    yearFilter: null,
    announcement: { text: '', seq: 0 },
    visitedWings: [],
    boostWing: null,
    prefs: {},
    skill: {},
    opened: [],
    jackpots: [],
    bluff: { won: 0, lost: 0, recent: [] },
    table: { round: null, staked: false, outcome: null, error: null }
};

const listeners = new Set<() => void>();
let seq = 0;

export const store = {
    get: (): State => state,
    set (patch: Partial<State> | ((s: State) => Partial<State>)): void
    {
        const next = typeof patch === 'function' ? patch(state) : patch;
        state = { ...state, ...next };
        listeners.forEach((l) => l());
    },
    subscribe (listener: () => void): () => void
    {
        listeners.add(listener);
        return () => listeners.delete(listener);
    },
    nextSeq: (): number => ++seq
};

export function useStore (): State
{
    return useSyncExternalStore(store.subscribe, store.get, store.get);
}

export function updateSettings (patch: Partial<Settings>): void
{
    store.set((s) => ({ settings: { ...s.settings, ...patch } }));
}

export function announce (text: string): void
{
    store.set({ announcement: { text, seq: store.nextSeq() } });
}

/** Show a guide message unless the visitor silenced the guide. `force` is for explicit requests. */
export function sayGuide (msg: Omit<GuideMessage, 'seq'>, opts: { once?: boolean; force?: boolean } = {}): void
{
    const s = store.get();
    if (!s.settings.guideEnabled && !opts.force) return;
    if (opts.once && s.guide.seen.includes(msg.id)) return;
    store.set({
        guide: {
            message: { ...msg, seq: store.nextSeq() },
            seen: s.guide.seen.includes(msg.id) ? s.guide.seen : [...s.guide.seen, msg.id]
        }
    });
}

export function dismissGuide (): void
{
    store.set((s) => ({ guide: { ...s.guide, message: null } }));
}

export function silenceGuide (): void
{
    store.set((s) => ({ guide: { ...s.guide, message: null }, settings: { ...s.settings, guideEnabled: false } }));
}
