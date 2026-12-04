import { useSyncExternalStore } from 'react';
import type { MascotMood } from '@musea/shared/receptionist';

// In-memory UI state. The optional visit API hydrates the server-owned snapshot.

export type Rarity = 'commune' | 'rare' | 'legendaire';

export interface Card {
    exhibitId: string;
    rarity: Rarity;
    operationId: string;
}

export type GuideFrequency = 'discreet' | 'balanced' | 'chatty';

export interface Settings {
    reducedEffects: boolean;
    reducedFlashes: boolean;
    shakeStrength: number;
    highContrast: boolean;
    textScale: 1 | 1.25 | 1.5 | 2;
    sound: boolean;
    guideEnabled: boolean;
    guideCompact: boolean;
    guideFrequency: GuideFrequency;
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
    settings: Settings;
    guide: { message: GuideMessage | null; seen: readonly string[] };
    tour: TourState | null;
    /** The place the player stands next to in the scene, for highlighting its HTML twin. */
    nearPlace: string | null;
    sceneReady: boolean;
    audienceConsent: boolean;
    gallery: { wingId: string; index: number } | null;
    /** Year selected at the wing terminal, or null for every year. */
    yearFilter: number | null;
    announcement: { text: string; seq: number };
    visitedWings: readonly string[];
    /** Wing the curator recommended: its memories get twice the roulette numbers (src/casino). */
    boostWing: string | null;
    /** Transient expressive mood for MUSEA's hologram sprite and receptionist portrait. */
    mascotMood: MascotMood;
}

const prefersReduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const prefersContrast = typeof matchMedia === 'function' && matchMedia('(prefers-contrast: more)').matches;

const GUIDE_STORAGE_KEY = 'musea:guide';
const DEFAULT_GUIDE = { guideEnabled: true, guideCompact: false, guideFrequency: 'balanced' } as const;

function readGuideSettings (): Pick<Settings, 'guideEnabled' | 'guideCompact' | 'guideFrequency'>
{
    try
    {
        const value = JSON.parse(localStorage.getItem(GUIDE_STORAGE_KEY) ?? 'null');
        if (!value || typeof value.guideEnabled !== 'boolean' || typeof value.guideCompact !== 'boolean') return DEFAULT_GUIDE;
        const { guideEnabled, guideCompact, guideFrequency } = value;
        return { guideEnabled, guideCompact, guideFrequency: guideFrequency === 'discreet' || guideFrequency === 'chatty' ? guideFrequency : 'balanced' };
    }
    catch { return DEFAULT_GUIDE; }
}

let state: State = {
    restored: [],
    balance: 0,
    cards: [],
    settings: { reducedEffects: prefersReduced, reducedFlashes: prefersReduced, shakeStrength: 0, highContrast: prefersContrast, textScale: 1, sound: false, ...readGuideSettings() },
    guide: { message: null, seen: [] },
    tour: null,
    nearPlace: null,
    sceneReady: false,
    audienceConsent: false,
    gallery: null,
    yearFilter: null,
    announcement: { text: '', seq: 0 },
    visitedWings: [],
    boostWing: null,
    mascotMood: 'idle'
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

export function useStore<T> (select: (state: State) => T): T
{
    const snapshot = (): T => select(store.get());
    return useSyncExternalStore(store.subscribe, snapshot, snapshot);
}

export function updateSettings (patch: Partial<Settings>): void
{
    const { settings, guide } = store.get();
    const next = { ...settings, ...patch };
    const { guideEnabled, guideCompact, guideFrequency } = next;
    if (guideEnabled !== settings.guideEnabled || guideCompact !== settings.guideCompact || guideFrequency !== settings.guideFrequency)
    {
        try { localStorage.setItem(GUIDE_STORAGE_KEY, JSON.stringify({ guideEnabled, guideCompact, guideFrequency })); }
        catch { /* The settings still work for this visit. */ }
    }
    store.set({ settings: next, guide: guideEnabled ? guide : { ...guide, message: null } });
}

export function announce (text: string): void
{
    store.set({ announcement: { text, seq: store.nextSeq() } });
}

/** Show a guide message unless the visitor silenced the guide. `force` is for explicit requests. */
export function sayGuide (msg: Omit<GuideMessage, 'seq'>, opts: { once?: boolean; force?: boolean; unsolicited?: boolean } = {}): void
{
    const s = store.get();
    if (!opts.force && (!s.settings.guideEnabled || (opts.unsolicited && s.settings.guideFrequency === 'discreet'))) return;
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
    updateSettings({ guideEnabled: false });
}

let moodTimer: ReturnType<typeof setTimeout> | null = null;

export function setMascotMood (mood: MascotMood, autoResetMs?: number): void
{
    if (moodTimer !== null)
    {
        clearTimeout(moodTimer);
        moodTimer = null;
    }
    store.set({ mascotMood: mood });
    if (autoResetMs && autoResetMs > 0)
    {
        moodTimer = setTimeout(() => {
            moodTimer = null;
            if (store.get().mascotMood === mood) store.set({ mascotMood: 'idle' });
        }, autoResetMs);
    }
}
