/*
 * Optional sound effects, synthesised with Web Audio: no audio file, no request.
 * Off by default. The context is created lazily and closed by dispose().
 */

type AudioCtor = typeof AudioContext;

export class CoffeeSound
{
    private ctx: AudioContext | null = null;

    private context (): AudioContext | null
    {
        if (this.ctx) return this.ctx;
        const Ctor: AudioCtor | undefined = typeof window === 'undefined'
            ? undefined
            : window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
        if (!Ctor) return null;
        try { this.ctx = new Ctor(); }
        catch { return null; }
        return this.ctx;
    }

    private tone (freq: number, start: number, duration: number, type: OscillatorType, gain: number): void
    {
        const ctx = this.context();
        if (!ctx) return;
        const t = ctx.currentTime + start;
        const osc = ctx.createOscillator();
        const vol = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        vol.gain.setValueAtTime(0.0001, t);
        vol.gain.exponentialRampToValueAtTime(gain, t + 0.02);
        vol.gain.exponentialRampToValueAtTime(0.0001, t + duration);
        osc.connect(vol).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + duration + 0.05);
    }

    /** A soft click of the machine switching on. */
    start (): void
    {
        this.tone(220, 0, 0.08, 'square', 0.03);
        this.tone(330, 0.06, 0.1, 'square', 0.02);
    }

    /** Two bright notes when the coffee is ready. */
    ready (): void
    {
        this.tone(784, 0, 0.25, 'sine', 0.08);
        this.tone(1175, 0.14, 0.4, 'sine', 0.07);
    }

    dispose (): void
    {
        const ctx = this.ctx;
        this.ctx = null;
        if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined);
    }
}
