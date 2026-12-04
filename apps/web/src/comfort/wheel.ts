import { PRESET_IDS, PRESETS, type PresetId } from './presets';

/*
 * Roue du Confort · how the wheel leans. Every profile starts with the same weight. Signals of
 * discomfort, measured in the browser and never sent anywhere, multiply the weight of the profile
 * that should help. The wheel is drawn with each slice as wide as its probability, so what the
 * visitor sees is exactly the chance of each profile.
 */

export interface Signals {
    /** Fast back-and-forth pointer movement in the last seconds (0–1). */
    jitter: number;
    /** Page zoom, pinch zoom or a large text setting (0–1). */
    zoom: number;
    /** Keyboard navigation without any pointer (0 or 1). */
    keyboard: number;
    /** The system asks for reduced motion (0 or 1). */
    reducedMotion: number;
    /** The system asks for more contrast or forced colours (0 or 1). */
    contrast: number;
    /** Long stays on a plaque: dense text (0–1). */
    longReading: number;
    /** Plaques closed within a few seconds (0–1). */
    quickCloses: number;
}

export const NO_SIGNALS: Signals = { jitter: 0, zoom: 0, keyboard: 0, reducedMotion: 0, contrast: 0, longReading: 0, quickCloses: 0 };

export interface Nudge { preset: PresetId; factor: number; reason: string }

const pct = (x: number): string => `${Math.round(x * 100)} %`;

/** Which profiles each signal favours, by how much, and why (shown to the visitor). */
export function nudges (s: Signals, active: PresetId | null = null): Nudge[]
{
    const out: Nudge[] = [];
    const add = (preset: PresetId, factor: number, reason: string): void => { if (factor > 1.01) out.push({ preset, factor, reason }); };
    add('zen', 1 + 3 * s.jitter, `Mouvements de souris rapides et saccadés (${pct(s.jitter)}) : une mise en page plus calme peut aider.`);
    add('zen', s.reducedMotion ? 2.5 : 1, 'Ton système demande de réduire les animations.');
    add('grand', 1 + 3 * s.zoom, `Page agrandie ou texte grossi (${pct(s.zoom)}) : un grand texte évite de zoomer.`);
    add('contraste', 1 + s.zoom, `Page agrandie (${pct(s.zoom)}) : un contraste plus fort se lit mieux de près.`);
    add('contraste', s.contrast ? 3 : 1, 'Ton système demande plus de contraste.');
    add('contraste', s.keyboard ? 1.8 : 1, 'Navigation au clavier : le focus très visible t’aide à te repérer.');
    add('audio', s.keyboard ? 1.5 : 1, 'Navigation au clavier : écouter les plaques peut être plus confortable.');
    add('falc', 1 + 2 * s.longReading, `Longues lectures sur les plaques (${pct(s.longReading)}) : des phrases plus courtes vont plus vite.`);
    add('dys', 1 + s.longReading, `Longues lectures sur les plaques (${pct(s.longReading)}) : une police plus lisible fatigue moins.`);
    add('falc', 1 + s.quickCloses, `Plaques refermées très vite (${pct(s.quickCloses)}) : une version courte peut donner envie de lire.`);
    add('audio', 1 + s.quickCloses, `Plaques refermées très vite (${pct(s.quickCloses)}) : on peut aussi les écouter.`);
    if (active) out.push({ preset: active, factor: 0.5, reason: `« ${PRESETS[active].label} » est déjà actif : la roue propose plutôt autre chose.` });
    return out;
}

export function weights (s: Signals, active: PresetId | null = null): Record<PresetId, number>
{
    const w = Object.fromEntries(PRESET_IDS.map((id) => [id, 1])) as Record<PresetId, number>;
    for (const n of nudges(s, active)) w[n.preset] *= n.factor;
    return w;
}

export function probabilities (w: Record<PresetId, number>): Record<PresetId, number>
{
    const total = PRESET_IDS.reduce((a, id) => a + w[id], 0);
    return Object.fromEntries(PRESET_IDS.map((id) => [id, w[id] / total])) as Record<PresetId, number>;
}

export interface Slice { id: PresetId; start: number; end: number; p: number }

/** Slices in degrees, clockwise from the pointer at the top; each is as wide as its probability. */
export function slices (p: Record<PresetId, number>): Slice[]
{
    let start = 0;
    return PRESET_IDS.map((id) => {
        const s = { id, start, end: start + p[id] * 360, p: p[id] };
        start = s.end;
        return s;
    });
}

function cryptoRandom (): number
{
    if (typeof crypto !== 'undefined' && 'getRandomValues' in crypto)
    {
        const buf = new Uint32Array(1);
        crypto.getRandomValues(buf);
        return buf[0] / 0x100000000;
    }
    return Math.random();
}

/** Weighted draw: the chance of each profile is exactly its slice of the wheel. */
export function drawPreset (p: Record<PresetId, number>, rand: () => number = cryptoRandom): { id: PresetId; at: number }
{
    const r = rand();
    const list = slices(p);
    const hit = list.find((s) => r * 360 < s.end) ?? list[list.length - 1];
    return { id: hit.id, at: r * 360 };
}

/** Wheel rotation (degrees, cumulative) that brings angle `at` under the top pointer after some turns. */
export function landingRotation (previous: number, at: number, turns = 4): number
{
    const current = ((previous % 360) + 360) % 360;
    const target = (((360 - at) % 360) + 360) % 360;
    return previous + turns * 360 + ((target - current + 360) % 360);
}
