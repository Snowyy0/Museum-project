import { store } from './state/store';

// Tiny synthesized sound effects. Sound is opt-in: nothing plays, and no AudioContext is created,
// until the visitor turns sound on in the settings. The casino module adds its sounds with `tone`.

let ctx: AudioContext | null = null;

function audio (): AudioContext | null
{
    if (!store.get().settings.sound) return null;
    if (!ctx)
    {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return null;
        ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
}

export function tone (freq: number, start: number, dur: number, type: OscillatorType = 'square', gain = 0.05): void
{
    const a = audio();
    if (!a) return;
    const t = a.currentTime + start;
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(a.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
}

export const sfx = {
    blip: (): void => tone(660, 0, 0.06),
    door: (): void => { tone(220, 0, 0.18, 'triangle', 0.08); tone(330, 0.08, 0.2, 'triangle', 0.06); },
    restore: (): void => [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.09, 0.22, 'triangle', 0.07)),
    tick: (): void => tone(1200, 0, 0.025, 'square', 0.03),
    reveal: (): void => [392, 523, 659].forEach((f, i) => tone(f, i * 0.07, 0.3, 'sine', 0.08)),
    error: (): void => tone(140, 0, 0.25, 'sawtooth', 0.05)
};
