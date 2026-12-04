import { beforeEach, expect, it, vi } from 'vitest';
import { NO_SIGNALS, nudges, weights, probabilities, slices, drawPreset, landingRotation } from '../apps/web/src/comfort/wheel';
import { PRESET_IDS } from '../apps/web/src/comfort/presets';
import { jitterOf } from '../apps/web/src/comfort/behaviour';
import { comfort, applyPreset, clearPreset } from '../apps/web/src/comfort/state';
import { store, updateSettings } from '../apps/web/src/state/store';

const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

beforeEach(() => {
    comfort.reset();
    updateSettings({ highContrast: false, textScale: 1, reducedEffects: false, reducedFlashes: false });
});

it('gives every profile the same chance without any signal', () => {
    const p = probabilities(weights(NO_SIGNALS));
    for (const id of PRESET_IDS) expect(p[id]).toBeCloseTo(1 / 6);
    expect(nudges(NO_SIGNALS)).toEqual([]);
});

it('leans towards a calmer layout when the pointer is agitated, and says why', () => {
    const s = { ...NO_SIGNALS, jitter: 1 };
    const p = probabilities(weights(s));
    expect(p.zen).toBeCloseTo(4 / 9);
    expect(nudges(s)[0]).toMatchObject({ preset: 'zen', factor: 4 });
    expect(nudges(s)[0].reason).toMatch(/souris/);
    const zoomed = probabilities(weights({ ...NO_SIGNALS, zoom: 1, contrast: 1 }));
    expect(zoomed.grand).toBeGreaterThan(1 / 6);
    expect(zoomed.contraste).toBeGreaterThan(zoomed.grand);
    expect(probabilities(weights(NO_SIGNALS, 'zen')).zen).toBeLessThan(1 / 6);
});

it('draws each profile with the chance its slice shows', () => {
    const p = probabilities(weights({ ...NO_SIGNALS, jitter: 0.5, longReading: 1 }));
    const list = slices(p);
    expect(list[list.length - 1].end).toBeCloseTo(360);
    list.forEach((s) => expect((s.end - s.start) / 360).toBeCloseTo(p[s.id]));
    const rand = seeded(7);
    const counts = Object.fromEntries(PRESET_IDS.map((id) => [id, 0])) as Record<string, number>;
    const n = 30000;
    for (let i = 0; i < n; i++) counts[drawPreset(p, rand).id]++;
    for (const id of PRESET_IDS) expect(Math.abs(counts[id] / n - p[id])).toBeLessThan(0.01);
});

it('lands the drawn angle exactly under the pointer after full turns', () => {
    for (const [previous, at] of [[0, 10], [1500, 359], [77, 180], [-30, 0]])
    {
        const r = landingRotation(previous, at, 4);
        expect((((at + r) % 360) + 360) % 360).toBeCloseTo(0);
        expect(r - previous).toBeGreaterThanOrEqual(4 * 360);
        expect(r - previous).toBeLessThan(5 * 360);
    }
});

it('detects fast back-and-forth pointer movement, not calm travel', () => {
    const shaky = Array.from({ length: 40 }, (_, i) => ({ t: i * 50, x: 400 + (i % 2 ? 80 : -80), y: 300 }));
    const calm = Array.from({ length: 40 }, (_, i) => ({ t: i * 50, x: 100 + i * 4, y: 300 }));
    expect(jitterOf(shaky)).toBeGreaterThan(0.5);
    expect(jitterOf(calm)).toBe(0);
});

it('restores the settings a profile changed, without undoing the visitor’s own changes', () => {
    applyPreset('zen', 'roue');
    expect(store.get().settings).toMatchObject({ reducedEffects: true, reducedFlashes: true });
    expect(comfort.get()).toMatchObject({ active: 'zen', source: 'roue' });
    updateSettings({ reducedFlashes: false }); // the visitor changes one setting by hand
    applyPreset('grand', 'choix');
    expect(store.get().settings).toMatchObject({ reducedEffects: false, reducedFlashes: false, textScale: 1.5 });
    clearPreset();
    expect(store.get().settings.textScale).toBe(1);
    expect(comfort.get().active).toBeNull();
    updateSettings({ textScale: 2 });
    applyPreset('grand', 'choix');
    expect(store.get().settings.textScale).toBe(2); // never shrinks enlarged text
});

it('keeps the original display settings available when a saved profile is turned off after reload', async () => {
    const disk = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => disk.get(key) ?? null, setItem: (key: string, value: string) => disk.set(key, value) });
    updateSettings({ textScale: 1.25 });
    applyPreset('grand', 'choix');
    vi.resetModules();

    const reloaded = await import('../apps/web/src/comfort/state');
    const { store: reloadedStore } = await import('../apps/web/src/state/store');
    expect(reloadedStore.get().settings.textScale).toBe(1.5);
    expect(reloaded.comfort.get().active).toBe('grand');
    reloaded.clearPreset();
    expect(reloadedStore.get().settings.textScale).toBe(1.25);
});
