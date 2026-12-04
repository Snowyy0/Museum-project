import { useSyncExternalStore } from 'react';
import type { Prefs } from '../ai/croupier.ts';
import type { Skill, BluffRound } from '../ai/bluff.ts';
import type { Bet, InsideKind, Settlement } from '../ai/roulette.ts';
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
    /** Winning pocket, 0–36. */
    number: number;
    /** Bets settled on this spin. */
    settlement: Settlement;
    /** The memory revealed by the winning number (a surprise on the zero). */
    exhibitId: string;
    rarity: Rarity;
    duplicate: boolean;
    reason: 'pocket' | 'zero';
    /** Wing whose three cards this spin completed (brelan d’aile), if any. */
    jackpot: WingId | null;
    balance: number;
}

export type Avatar = 'voyageur' | 'pique' | 'coeur' | 'carreau' | 'trefle';

export interface Settings {
    reducedEffects: boolean;
    highContrast: boolean;
    textScale: 1 | 1.25 | 1.5 | 2;
    sound: boolean;
    guideEnabled: boolean;
    avatar: Avatar;
    /** « Réduire les flashs »: white flashes become a static tint. */
    reduceFlashes: boolean;
    /** Camera shake strength, 0–100 %. */
    shakeStrength: number;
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
    /** French roulette table: chips on the layout (already taken from the balance), last results. */
    roulette: {
        bets: readonly Bet[];
        lastBets: readonly Bet[];
        history: readonly number[];
        chip: 1 | 5 | 10;
        kind: InsideKind;
        phase: 'jeux' | 'rien';
        message: string | null;
    };
}

const prefersReduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const prefersContrast = typeof matchMedia === 'function' && matchMedia('(prefers-contrast: more)').matches;

let state: State = {
    restored: [],
    balance: 0,
    cards: [],
    spins: {},
    settings: { reducedEffects: prefersReduced, highContrast: prefersContrast, textScale: 1, sound: false, guideEnabled: true, avatar: 'voyageur', reduceFlashes: prefersReduced, shakeStrength: 70 },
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
    table: { round: null, staked: false, outcome: null, error: null },
    roulette: { bets: [], lastBets: [], history: [], chip: 1, kind: 'plein', phase: 'jeux', message: null }
};

const listeners = new Set<() => void>();
let seq = 0;

export const store = {
    get: (): State => state,
    set (patch: Partial<State> | ((s: State) => Partial<State>)): void
    {
        const prev = state;
        const next = typeof patch === 'function' ? patch(state) : patch;
        state = { ...state, ...next };
        listeners.forEach((l) => l());
        emitStateEvents(prev, state);
    },
    subscribe (listener: () => void): () => void
    {
        listeners.add(listener);
        return () => listeners.delete(listener);
    },
    nextSeq: (): number => ++seq
};

/*
 * Explicit state events for the game HUD and scenery (skills: drive the HUD from events, never poll;
 * set the initial value once on connect because events do not replay).
 *   state:balance_changed (balance, previous)   state:memory_restored (exhibitId)
 *   state:card_collected (card)                  state:jackpot (wingId)
 *   state:settings_changed (settings)            state:guide_changed (hasMessage)
 *   state:year_filter_changed (year | null)       state:odds_changed ()
 */
type StateListener = (...args: never[]) => void;
const stateEvents = new Map<string, Set<StateListener>>();

export function onState (name: string, fn: StateListener): () => void
{
    if (!stateEvents.has(name)) stateEvents.set(name, new Set());
    stateEvents.get(name)!.add(fn);
    return () => stateEvents.get(name)?.delete(fn);
}

function emitState (name: string, ...args: unknown[]): void
{
    stateEvents.get(name)?.forEach((fn) => (fn as (...a: unknown[]) => void)(...args));
}

function emitStateEvents (prev: State, next: State): void
{
    if (prev.balance !== next.balance) emitState('state:balance_changed', next.balance, prev.balance);
    if (prev.restored !== next.restored) next.restored.filter((id) => !prev.restored.includes(id)).forEach((id) => emitState('state:memory_restored', id));
    if (prev.cards !== next.cards) next.cards.slice(prev.cards.length).forEach((c) => emitState('state:card_collected', c));
    if (prev.jackpots !== next.jackpots) next.jackpots.filter((w) => !prev.jackpots.includes(w)).forEach((w) => emitState('state:jackpot', w));
    if (prev.settings !== next.settings) emitState('state:settings_changed', next.settings);
    if ((prev.guide.message === null) !== (next.guide.message === null)) emitState('state:guide_changed', next.guide.message !== null);
    if (prev.yearFilter !== next.yearFilter) emitState('state:year_filter_changed', next.yearFilter);
    if (prev.prefs !== next.prefs || prev.boostWing !== next.boostWing || prev.cards !== next.cards) emitState('state:odds_changed');
}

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
