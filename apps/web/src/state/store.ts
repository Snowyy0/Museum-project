import { useSyncExternalStore } from 'react';
import type { MascotMood } from '@musea/shared/receptionist';
import { isWingId, type WingId } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import type { Bet } from '../casino/rules/roulette';
import { parseSaved, readStorage, saveStorage, savedCount } from './browserStorage';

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
    hubSound: boolean;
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

export interface LocalRoulette {
    prison: readonly Bet[];
    jackpots: readonly WingId[];
    history: readonly number[];
}

export const emptyLocalRoulette: LocalRoulette = { prison: [], jackpots: [], history: [] };

export interface State {
    restored: readonly string[];
    balance: number;
    cards: readonly Card[];
    localRoulette: LocalRoulette;
    settings: Settings;
    guide: { message: GuideMessage | null; seen: readonly string[] };
    tour: TourState | null;
    /** The place the player stands next to in the scene, for highlighting its HTML twin. */
    nearPlace: string | null;
    sceneReady: boolean;
    audienceConsent: boolean | null;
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
const DISPLAY_STORAGE_KEY = 'musea:display:v1';
const EXPERIENCE_STORAGE_KEY = 'musea:experience:v1';
const AUDIENCE_STORAGE_KEY = 'musea:audience:v1';
const AUDIENCE_CHOICE_TTL = 180 * 24 * 60 * 60 * 1000;
const DEFAULT_GUIDE = { guideEnabled: true, guideCompact: false, guideFrequency: 'balanced' } as const;

function readAudienceConsent (): boolean | null
{
    try
    {
        const value = JSON.parse(localStorage.getItem(AUDIENCE_STORAGE_KEY) ?? 'null');
        return typeof value?.accepted === 'boolean' && Number.isFinite(value.expires) && Date.now() < value.expires
            ? value.accepted : null;
    }
    catch { return null; }
}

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

type DisplaySettings = Omit<Settings, keyof typeof DEFAULT_GUIDE>;

export function validDisplaySettings (value: object): Partial<DisplaySettings>
{
    const { reducedEffects, reducedFlashes, highContrast, shakeStrength, textScale, sound, hubSound } = value as Record<string, unknown>;
    return {
        ...(typeof reducedEffects === 'boolean' && { reducedEffects }),
        ...(typeof reducedFlashes === 'boolean' && { reducedFlashes }),
        ...(typeof highContrast === 'boolean' && { highContrast }),
        ...(typeof sound === 'boolean' && { sound }),
        ...(typeof hubSound === 'boolean' && { hubSound }),
        ...(savedCount(shakeStrength) && shakeStrength <= 100 && { shakeStrength }),
        ...((textScale === 1 || textScale === 1.25 || textScale === 1.5 || textScale === 2) && { textScale })
    };
}

function readExperience (): Pick<State, 'tour' | 'boostWing'>
{
    const saved = parseSaved(readStorage(EXPERIENCE_STORAGE_KEY));
    const tour = saved?.tour;
    const boostWing = typeof saved?.boostWing === 'string' && isWingId(saved.boostWing) ? saved.boostWing : null;
    if (tour && typeof tour === 'object' && 'id' in tour && 'index' in tour && typeof tour.id === 'string' && savedCount(tour.index))
    {
        const definition = catalogue.tours.find((item) => item.id === tour.id);
        if (definition && tour.index < definition.stops.length)
            return { tour: { id: tour.id, index: tour.index }, boostWing };
    }
    return { tour: null, boostWing };
}

let state: State = {
    restored: [],
    balance: 0,
    cards: [],
    localRoulette: emptyLocalRoulette,
    settings: {
        reducedEffects: prefersReduced, reducedFlashes: prefersReduced, shakeStrength: 0, highContrast: prefersContrast, textScale: 1, sound: false, hubSound: true,
        ...validDisplaySettings(parseSaved(readStorage(DISPLAY_STORAGE_KEY)) ?? {}), ...readGuideSettings()
    },
    guide: { message: null, seen: [] },
    ...readExperience(),
    nearPlace: null,
    sceneReady: false,
    audienceConsent: readAudienceConsent(),
    gallery: null,
    yearFilter: null,
    announcement: { text: '', seq: 0 },
    visitedWings: [],
    mascotMood: 'idle'
};

const listeners = new Set<() => void>();
let seq = 0;

export const store = {
    get: (): State => state,
    set (patch: Partial<State> | ((s: State) => Partial<State>)): void
    {
        const next = typeof patch === 'function' ? patch(state) : patch;
        const previous = state;
        state = { ...state, ...next };
        if (state.tour !== previous.tour || state.boostWing !== previous.boostWing)
            saveStorage(EXPERIENCE_STORAGE_KEY, { tour: state.tour, boostWing: state.boostWing });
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

export function setAudienceConsent (accepted: boolean): void
{
    try { localStorage.setItem(AUDIENCE_STORAGE_KEY, JSON.stringify({ accepted, expires: Date.now() + AUDIENCE_CHOICE_TTL })); }
    catch { /* The choice still applies to the current visit. */ }
    store.set({ audienceConsent: accepted });
}

if (typeof window !== 'undefined') window.addEventListener('storage', (event) => {
    if (event.key === AUDIENCE_STORAGE_KEY || event.key === null) store.set({ audienceConsent: readAudienceConsent() });
});

export function updateSettings (patch: Partial<Settings>): void
{
    const { settings, guide } = store.get();
    const next = { ...settings, ...patch };
    const display = validDisplaySettings(patch);
    if (Object.keys(display).length > 0)
        saveStorage(DISPLAY_STORAGE_KEY, { ...validDisplaySettings(parseSaved(readStorage(DISPLAY_STORAGE_KEY)) ?? {}), ...display });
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
