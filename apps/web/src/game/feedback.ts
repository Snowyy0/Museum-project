import { BlendModes, TintModes, type Scene, type GameObjects, type Tweens } from 'phaser';
import { store } from '../state/store';
import { sfx } from '../sfx';
import { EventBus } from './EventBus';
import { D } from './art/canvas';

/*
 * One entry point for all juice, as .agents/skills/game-feel and docs/DESIGN_SYSTEM.md require:
 * every event gets a tier, and the tier decides the bundle (sound, particles, shake, hit-stop,
 * flash, zoom, number pop). Feedback never moves collision geometry, never delays navigation and
 * never blocks input. Every effect returns exactly to its rest value, also when events overlap.
 *
 * Tiers (skill table):
 *   small   trauma 0.10–0.20 · no hit-stop      · 0–4 particles   · tick SFX
 *   medium  trauma 0.30–0.50 · 0.04–0.06 s stop  · 6–12 particles  · flash
 *   large   trauma 0.70–1.00 · 0.10–0.15 s stop  · 20–40 particles · flash, zoom, number
 */

export type Tier = 'small' | 'medium' | 'large';

export type FeedbackEvent =
    | 'interact' | 'door' | 'tick' | 'chip' | 'card_dealt' | 'dice' | 'error' | 'ball_landed'   // small
    | 'memory_restored' | 'card_revealed' | 'bluff_won' | 'bluff_lost' | 'coin_rain' | 'payout'   // medium
    | 'card_legendary' | 'jackpot';                                   // large: finishing a round

export const TIER_OF: Record<FeedbackEvent, Tier> = {
    interact: 'small', door: 'small', tick: 'small', chip: 'small', card_dealt: 'small', dice: 'small', error: 'small', ball_landed: 'small',
    memory_restored: 'medium', card_revealed: 'medium', bluff_won: 'medium', bluff_lost: 'medium', coin_rain: 'medium', payout: 'medium',
    card_legendary: 'large', jackpot: 'large'
};

const BUNDLE: Record<Tier, { trauma: number; stop: number; particles: number; flash: boolean; zoom: boolean; number: boolean }> = {
    small: { trauma: 0.15, stop: 0, particles: 3, flash: false, zoom: false, number: false },
    medium: { trauma: 0.35, stop: 0.05, particles: 10, flash: true, zoom: false, number: false },
    large: { trauma: 0.8, stop: 0.12, particles: 32, flash: true, zoom: true, number: true }
};

const SOUND: Record<FeedbackEvent, (() => void) | null> = {
    interact: sfx.blip, door: sfx.door, tick: sfx.tick, chip: sfx.chip, card_dealt: sfx.flip, dice: sfx.dice, error: sfx.error, ball_landed: sfx.ballLand,
    memory_restored: sfx.restore, card_revealed: sfx.reveal, bluff_won: sfx.win, bluff_lost: sfx.lose, coin_rain: sfx.jackpot, payout: sfx.win,
    card_legendary: sfx.reveal, jackpot: sfx.jackpot
};

// Small events that only make a sound: the routine ones (skill: "footsteps get the small tier or nothing").
const SOUND_ONLY = new Set<FeedbackEvent>(['interact', 'door', 'tick', 'chip', 'card_dealt', 'dice', 'error', 'ball_landed']);

export interface FeedbackOptions {
    x?: number;
    y?: number;
    /** Sprite that flashes white for a few frames (medium and large). */
    target?: GameObjects.Image | GameObjects.Sprite;
    /** Tint of the particles. */
    tint?: number | number[];
    /** Text for the number pop (large tier, or forced). */
    number?: string;
    /** Persistent label shown instead of motion and flash when effects are reduced. */
    reducedLabel?: string;
}

// ---- Trauma-based camera shake (pattern 1): shake = trauma², summed sines, decays in real time.
const DECAY = 1.2;
const MAX_OFFSET = { x: 8, y: 6 };
const MAX_ROLL = 0.05;

interface ShakeState { trauma: number; t: number; last: number; base: { x: number; y: number } }
const shakes = new WeakMap<Scene, ShakeState>();

function settings ()
{
    return store.get().settings;
}

export function addTrauma (scene: Scene, amount: number): void
{
    const s = settings();
    if (s.reducedEffects || s.shakeStrength === 0) return;
    let st = shakes.get(scene);
    if (!st)
    {
        const cam = scene.cameras.main;
        st = { trauma: 0, t: 0, last: performance.now(), base: { x: cam.scrollX, y: cam.scrollY } };
        shakes.set(scene, st);
        const state = st;
        const tick = (): void => {
            const now = performance.now();
            const realDt = Math.min(0.1, (now - state.last) / 1000);
            state.last = now;
            if (state.trauma <= 0) return;
            state.trauma = Math.max(0, state.trauma - DECAY * realDt);
            const strength = settings().shakeStrength / 100;
            const shake = state.trauma * state.trauma * strength;
            state.t += realDt * 30;
            cam.setScroll(state.base.x + MAX_OFFSET.x * shake * Math.sin(state.t * 1.7), state.base.y + MAX_OFFSET.y * shake * Math.sin(state.t * 2.3));
            cam.setRotation(settings().reducedEffects ? 0 : MAX_ROLL * shake * Math.sin(state.t * 1.1));
            if (state.trauma === 0) { cam.setScroll(state.base.x, state.base.y); cam.setRotation(0); }
        };
        scene.events.on('update', tick);
        scene.events.once('shutdown', () => { scene.events.off('update', tick); shakes.delete(scene); });
    }
    st.last = performance.now();
    st.trauma = Math.min(1, st.trauma + amount);
}

export function trauma (scene: Scene): number
{
    return shakes.get(scene)?.trauma ?? 0;
}

// ---- Hit-stop (pattern 2): slow time, restore after a REAL-time delay; only the newest call restores.
let hitStopId = 0;
let hitStopUntil = 0;

export function hitStop (scene: Scene, duration: number, slow = 0.05): void
{
    if (duration <= 0 || settings().reducedEffects) return;
    const now = performance.now();
    if (now < hitStopUntil) return; // one per impact: skip hits that land during an active stop
    const myId = ++hitStopId;
    hitStopUntil = now + duration * 1000;
    scene.time.timeScale = slow;
    scene.tweens.timeScale = slow;
    scene.anims.globalTimeScale = slow;
    window.setTimeout(() => {
        if (myId !== hitStopId) return; // a newer hit-stop owns the restore
        scene.time.timeScale = 1;
        scene.tweens.timeScale = 1;
        scene.anims.globalTimeScale = 1;
    }, duration * 1000);
}

// ---- Flash: never more than three per second (WCAG 2.3.1); « Réduire les flashs » → static tint.
const flashTimes: number[] = [];

function flash (scene: Scene, opts: FeedbackOptions, large: boolean): void
{
    const s = settings();
    if (s.reduceFlashes || s.reducedEffects) return; // replaced by the persistent tint/label below
    const now = performance.now();
    while (flashTimes.length && now - flashTimes[0] > 1000) flashTimes.shift();
    if (flashTimes.length >= 3) return;
    flashTimes.push(now);
    const target = opts.target;
    if (target)
    {
        // Tint the sprite white for 2–3 frames, then back to its normal colours.
        target.setTint(0xffffff).setTintMode(TintModes.FILL);
        window.setTimeout(() => { if (target.active) target.clearTint().setTintMode(TintModes.MULTIPLY); }, 50);
    }
    if (large) scene.cameras.main.flash(120, 255, 241, 213, true);
}

// ---- Zoom punch (large only; cut by reduced camera motion).
function zoomPunch (scene: Scene): void
{
    if (settings().reducedEffects) return;
    const cam = scene.cameras.main;
    scene.tweens.killTweensOf(cam);
    cam.setZoom(D);
    scene.tweens.add({ targets: cam, zoom: D * 1.04, duration: 90, yoyo: true, ease: 'Sine.easeOut', onComplete: () => cam.setZoom(D) });
}

// ---- Number pop: rises, fades, eases out, random horizontal drift so stacked pops fan out.
export function numberPop (scene: Scene, x: number, y: number, text: string, color = '#ffd38a'): void
{
    const label = scene.add.text(x, y, text, { fontFamily: '"Press Start 2P"', fontSize: '8px', color, backgroundColor: '#121016', padding: { x: 2, y: 2 } }).setOrigin(0.5).setDepth(30000);
    if (settings().reducedEffects) { scene.time.delayedCall(1200, () => label.destroy()); return; }
    scene.tweens.add({ targets: label, y: y - 22, x: x + (Math.random() - 0.5) * 16, alpha: 0, duration: 900, ease: 'Cubic.easeOut', onComplete: () => label.destroy() });
}

/** Squash and stretch, then spring back with overshoot (pattern 3). Reuses one tween per target so
 *  a retrigger never leaves two tweens fighting over the scale; other tweens (an idle bob) keep running. */
const pops = new WeakMap<object, Tweens.Tween>();

export function pop (scene: Scene, target: GameObjects.Components.Transform & GameObjects.GameObject, rest = 1): void
{
    const previous = pops.get(target);
    if (previous) { previous.stop(); pops.delete(target); }
    target.setScale(rest);
    if (settings().reducedEffects) return;
    target.setScale(rest * 1.3, rest * 0.7);
    const tween = scene.tweens.add({
        targets: target, scaleX: rest, scaleY: rest, duration: 180, ease: 'Back.easeOut',
        onComplete: () => { target.setScale(rest); pops.delete(target); },
        onStop: () => target.setScale(rest)
    });
    pops.set(target, tween);
}

/** Persistent label used instead of motion and flash when effects are reduced. */
function persistentLabel (scene: Scene, x: number, y: number, text: string): void
{
    scene.add.text(x, y, text, { fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#9ff0b8', backgroundColor: '#121016', padding: { x: 3, y: 2 } }).setOrigin(0.5).setDepth(29000);
}

export function feedback (scene: Scene, event: FeedbackEvent, opts: FeedbackOptions = {}): void
{
    const tier = TIER_OF[event];
    const b = BUNDLE[tier];
    SOUND[event]?.();
    if (SOUND_ONLY.has(event)) return;
    const s = settings();
    const x = opts.x ?? 320;
    const y = opts.y ?? 180;

    if (s.reducedEffects)
    {
        if (opts.reducedLabel) persistentLabel(scene, x, y - 18, opts.reducedLabel);
        return; // score and rewards are unchanged; only motion and flashes are dropped
    }
    addTrauma(scene, b.trauma);
    hitStop(scene, b.stop);
    if (b.flash) flash(scene, opts, tier === 'large');
    if (b.particles > 0)
    {
        const burst = scene.add.particles(x, y, 'sparkle', {
            speed: { min: 20, max: tier === 'large' ? 120 : 70 }, lifespan: 800, scale: { start: 1, end: 0 },
            tint: opts.tint ?? [0xffd38a, 0x78f2eb, 0xfff1d5], blendMode: BlendModes.ADD, emitting: false
        }).setDepth(25000);
        burst.explode(b.particles);
        scene.time.delayedCall(1200, () => burst.destroy());
    }
    if (b.zoom) zoomPunch(scene);
    if (b.number || opts.number) numberPop(scene, x, y - 20, opts.number ?? '+1');
}

/** From the HTML shell: ask the visible scene to play an event's feedback (sound only if no scene is shown). */
export function requestFeedback (event: FeedbackEvent): void
{
    if (EventBus.listenerCount('react:feedback') > 0) EventBus.emit('react:feedback', event);
    else SOUND[event]?.();
}
