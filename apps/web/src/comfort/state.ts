import { useSyncExternalStore } from 'react';
import { store, updateSettings, announce, validDisplaySettings, type Settings } from '../state/store';
import { parseSaved, readStorage, saveStorage } from '../state/browserStorage';
import { PRESET_IDS, PRESETS, type PresetId, type ComfortFont } from './presets';
import { NO_SIGNALS, type Signals } from './wheel';

// Save the visitor's chosen profile and font. Behavioural signals stay in the current tab.

export interface ComfortState {
    active: PresetId | null;
    /** How the profile was chosen: landed by the wheel or picked directly. */
    source: 'roue' | 'choix' | null;
    font: ComfortFont;
    /** Settings the profile changed, with their previous values, to put back when it is turned off. */
    saved: Partial<Settings> | null;
    signals: Signals;
    /** Wheel animation: cumulative rotation and the probabilities frozen for the current spin. */
    wheel: { rotation: number; spinning: boolean; frozen: Record<PresetId, number> | null; landed: PresetId | null };
}

const COMFORT_STORAGE_KEY = 'musea:comfort:v1';
const previousProfile = parseSaved(readStorage(COMFORT_STORAGE_KEY));
const active = PRESET_IDS.find((id) => id === previousProfile?.active) ?? null;
const previousSettings = previousProfile?.saved;
const initial: ComfortState = {
    active,
    source: active ? (previousProfile?.source === 'roue' ? 'roue' : 'choix') : null,
    font: previousProfile?.font === 'opendyslexic' ? 'opendyslexic' : 'atkinson',
    saved: active && previousSettings && typeof previousSettings === 'object' ? validDisplaySettings(previousSettings) : null,
    signals: NO_SIGNALS,
    wheel: { rotation: 0, spinning: false, frozen: null, landed: null }
};
let state = initial;
const listeners = new Set<() => void>();

export const comfort = {
    get: (): ComfortState => state,
    set (patch: Partial<ComfortState> | ((s: ComfortState) => Partial<ComfortState>)): void
    {
        const previous = state;
        state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
        const { active, source, font, saved } = state;
        if (active !== previous.active || source !== previous.source || font !== previous.font || saved !== previous.saved)
            saveStorage(COMFORT_STORAGE_KEY, { active, source, font, saved });
        listeners.forEach((l) => l());
    },
    subscribe (listener: () => void): () => void
    {
        listeners.add(listener);
        return () => listeners.delete(listener);
    },
    /** Tests only. */
    reset (): void { state = initial; listeners.forEach((l) => l()); }
};

export function useComfort<T> (select: (s: ComfortState) => T): T
{
    const snapshot = (): T => select(comfort.get());
    return useSyncExternalStore(comfort.subscribe, snapshot, snapshot);
}

/** Put back the settings a profile changed, unless the visitor changed them again since. */
function restore (): void
{
    const { active, saved } = comfort.get();
    if (!active || !saved) return;
    const current = store.get().settings;
    const applied = PRESETS[active].settings;
    const back: Partial<Settings> = {};
    for (const key of Object.keys(saved) as Array<keyof Settings>)
    {
        if (current[key] === applied[key]) (back as Record<string, unknown>)[key] = saved[key];
    }
    if (Object.keys(back).length > 0) updateSettings(back);
}

export function applyPreset (id: PresetId, source: 'roue' | 'choix'): void
{
    restore();
    const preset = PRESETS[id];
    const current = store.get().settings;
    const patch: Partial<Settings> = { ...preset.settings };
    // Never shrink text the visitor already enlarged.
    if (patch.textScale !== undefined && current.textScale >= patch.textScale) delete patch.textScale;
    const saved: Partial<Settings> = {};
    for (const key of Object.keys(patch) as Array<keyof Settings>) (saved as Record<string, unknown>)[key] = current[key];
    comfort.set({ active: id, source, saved });
    if (Object.keys(patch).length > 0) updateSettings(patch);
    announce(`Profil de confort « ${preset.label} » activé. ${preset.description}`);
}

export function clearPreset (): void
{
    const { active } = comfort.get();
    if (!active) return;
    restore();
    comfort.set({ active: null, source: null, saved: null });
    announce('Affichage normal rétabli.');
}

export function setComfortFont (font: ComfortFont): void
{
    comfort.set({ font });
}
