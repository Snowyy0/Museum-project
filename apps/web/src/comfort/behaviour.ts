import { store } from '../state/store';
import { comfort } from './state';
import type { Signals } from './wheel';

/*
 * Behaviour signals for the Roue du Confort, measured in this browser only. Nothing is stored or
 * sent: the values live in memory, feed the wheel's weights and are shown to the visitor with the
 * reason for each nudge.
 */

const WINDOW_MS = 5000;
const clamp = (x: number): number => Math.max(0, Math.min(1, x));

interface Sample { t: number; x: number; y: number }

let samples: Sample[] = [];
let navKeys: number[] = [];
let lastPointer = 0;
let readings: number[] = [];   // seconds spent on each closed plaque
let jitter = 0;

/** A plaque stayed open this long (seconds). Long stays and very quick closes are both signals. */
export function noteReading (seconds: number): void
{
    readings = [...readings, seconds].slice(-8);
}

/** Pointer jitter: direction reversals per second while moving fast, over the last five seconds. */
export function jitterOf (points: readonly Sample[]): number
{
    if (points.length < 4) return 0;
    let reversals = 0;
    let distance = 0;
    let lastSign = 0;
    for (let i = 1; i < points.length; i++)
    {
        const dx = points[i].x - points[i - 1].x;
        const dy = points[i].y - points[i - 1].y;
        distance += Math.hypot(dx, dy);
        const main = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
        if (Math.abs(main) < 6) continue;
        const sign = Math.sign(main);
        if (lastSign !== 0 && sign !== lastSign) reversals++;
        lastSign = sign;
    }
    const seconds = Math.max(0.5, (points[points.length - 1].t - points[0].t) / 1000);
    const speed = distance / seconds;
    return speed < 500 ? 0 : clamp((reversals / seconds - 1) / 4);
}

function measure (now: number, baseDpr: number): Signals
{
    samples = samples.filter((s) => now - s.t <= WINDOW_MS);
    navKeys = navKeys.filter((t) => now - t <= 30000);
    // Decays slowly so a burst of agitation is still visible when the visitor reaches the wheel.
    jitter = Math.max(jitterOf(samples), jitter * 0.85);
    const pinch = window.visualViewport?.scale ?? 1;
    const browserZoom = window.devicePixelRatio / baseDpr;
    const textScale = store.get().settings.textScale;
    const zoom = clamp((Math.max(pinch, browserZoom, textScale) - 1.1) / 0.9);
    const keyboard = navKeys.length >= 10 && now - lastPointer > 30000 ? 1 : 0;
    const media = (q: string): boolean => typeof matchMedia === 'function' && matchMedia(q).matches;
    const long = readings.filter((s) => s >= 45).length;
    const quick = readings.filter((s) => s < 4).length;
    return {
        jitter: Math.round(jitter * 100) / 100,
        zoom: Math.round(zoom * 100) / 100,
        keyboard,
        reducedMotion: media('(prefers-reduced-motion: reduce)') ? 1 : 0,
        contrast: media('(prefers-contrast: more)') || media('(forced-colors: active)') ? 1 : 0,
        longReading: clamp(long / 3),
        quickCloses: clamp(quick / 3)
    };
}

function changed (a: Signals, b: Signals): boolean
{
    return (Object.keys(a) as Array<keyof Signals>).some((k) => Math.abs(a[k] - b[k]) >= 0.05);
}

/** Start measuring (once, from the app shell). Returns the function that stops it. */
export function watchBehaviour (): () => void
{
    const baseDpr = window.devicePixelRatio || 1;
    const onMove = (e: PointerEvent): void => {
        if (e.pointerType !== 'mouse') return;
        lastPointer = performance.now();
        samples.push({ t: lastPointer, x: e.clientX, y: e.clientY });
        if (samples.length > 400) samples = samples.slice(-300);
    };
    const onDown = (): void => { lastPointer = performance.now(); };
    const onKey = (e: KeyboardEvent): void => {
        if (['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', ' '].includes(e.key)) navKeys.push(performance.now());
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('keydown', onKey, { passive: true });
    const tick = (): void => {
        const next = measure(performance.now(), baseDpr);
        if (changed(next, comfort.get().signals)) comfort.set({ signals: next });
    };
    tick();
    const timer = window.setInterval(tick, 1500);
    return () => {
        window.clearInterval(timer);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerdown', onDown);
        window.removeEventListener('keydown', onKey);
    };
}
