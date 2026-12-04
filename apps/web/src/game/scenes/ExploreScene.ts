import { Scene, Input, Math as PMath, type GameObjects, type Tweens, type Types } from 'phaser';
import { EventBus } from '../EventBus';
import { Player } from '../objects/Player';
import { store, onState, type Settings } from '../../state/store';
import { feedback, type FeedbackEvent } from '../feedback';
import type { Place } from '../../places';
import { coinRain } from '../effects';
import { setupCamera } from '../hd';
import { D } from '../art/canvas';
import { virtualInput, gameHasFocus } from '../virtualInput';
import { STR } from '../strings';

export type GameCommand = 'menu' | 'list' | 'guide-toggle' | 'sound-toggle' | 'hall' | 'help' | 'dice' | 'bluff-deal' | 'bluff-true' | 'bluff-false';

export const COMMAND_KEYS: Record<string, GameCommand> = { escape: 'menu', p: 'menu', l: 'list', g: 'guide-toggle', m: 'sound-toggle', h: 'hall', k: 'help', '?': 'help', r: 'dice' };

export interface PlaceSpot {
    place: Place;
    /** Where the key prompt floats. */
    promptX: number;
    promptY: number;
    /** Distance from the player in scene units; near when ≤ `reach`. */
    distance: () => number;
    reach: number;
    /** Pointer hit area in screen space. */
    hit: { x: number; y: number; w: number; h: number };
}

const SPEED = 72;

/**
 * Shared behaviour for walkable scenes: keyboard and pointer movement, nearest interactable,
 * the floating key prompt, ambient effects that obey « Réduire les effets », and scene exits.
 */
export abstract class ExploreScene extends Scene
{
    protected player!: Player;
    protected spots = new Map<string, PlaceSpot>();
    protected nearId: string | null = null;
    private keys!: Record<string, Input.Keyboard.Key>;
    private prompt!: GameObjects.Container;
    private promptLabel!: GameObjects.Text;
    private walkTarget: { x: number; y: number } | null = null;
    private ambient: Tweens.Tween[] = [];
    private emitters: GameObjects.Particles.ParticleEmitter[] = [];
    private leaving = false;
    private unsubscribers: Array<() => void> = [];
    protected reduced = store.get().settings.reducedEffects;

    /** Move the player along a normalised screen direction. Returns the distance actually moved. */
    protected abstract moveBy (sx: number, sy: number, dist: number): number;
    protected abstract playerScreen (): { x: number; y: number };

    protected setupExplore (): void
    {
        this.leaving = false;
        this.spots.clear();
        this.ambient = [];
        this.emitters = [];
        this.nearId = null;
        this.walkTarget = null;
        this.reduced = store.get().settings.reducedEffects;

        const kb = this.input.keyboard!;
        this.keys = kb.addKeys({
            up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT',
            w: 'W', z: 'Z', a: 'A', q: 'Q', s: 'S', d: 'D', shift: 'SHIFT', space: 'SPACE'
        }, true) as Record<string, Input.Keyboard.Key>;
        kb.on('keydown', this.onKey, this);

        this.input.on('pointerdown', this.onPointer, this);
        this.input.gamepad?.on('down', this.onPadButton, this);
        const onTouchInteract = (): void => this.interact();
        EventBus.on('react:interact-near', onTouchInteract);
        this.events.once('shutdown', () => EventBus.off('react:interact-near', onTouchInteract));

        const key = this.add.image(0, 0, 'keycap');
        const letter = this.add.text(0, -1, STR.interactKey, { fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#78f2eb' }).setOrigin(0.5);
        this.promptLabel = this.add.text(0, -14, '', {
            fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#fff1d5', backgroundColor: '#121016', padding: { x: 4, y: 3 }
        }).setOrigin(0.5, 1);
        this.prompt = this.add.container(0, 0, [this.promptLabel, key, letter]).setDepth(10000).setVisible(false);
        // Canvas text follows the text-size setting (whole-pixel 2× from 150 %), so prompts stay readable at 200 %.
        this.prompt.setScale(store.get().settings.textScale >= 1.5 ? 2 : 1);
        this.addAmbient({ targets: [key, letter], y: '-=2', duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

        // Explicit state events; subclasses set their initial state once in create().
        this.unsubscribers = [
            onState('state:settings_changed', (s: Settings) => this.onSettings(s)),
            onState('state:guide_changed', (has: boolean) => this.onGuide(has))
        ];
        const rain = (): void => { feedback(this, 'coin_rain'); coinRain(this, this.reduced); };
        const onFeedback = (event: FeedbackEvent): void => feedback(this, event);
        EventBus.on('react:coin-rain', rain);
        EventBus.on('react:feedback', onFeedback);
        this.events.once('shutdown', () => { EventBus.off('react:coin-rain', rain); EventBus.off('react:feedback', onFeedback); });
        this.events.once('shutdown', () => {
            this.unsubscribers.forEach((u) => u());
            this.input.keyboard?.off('keydown', this.onKey, this);
            this.input.off('pointerdown', this.onPointer, this);
            this.input.gamepad?.off('down', this.onPadButton, this);
            EventBus.emit('game:near', null);
        });
        setupCamera(this);
        this.add.image(320, 180, 'vignette').setScale(2).setDepth(19000).setAlpha(0.9);
        this.cameras.main.fadeIn(this.reduced ? 0 : 320, 11, 7, 9);
        if (!this.reduced)
        {
            // Arrive with a gentle push-in that settles at rest (Cubic ease-out).
            const cam = this.cameras.main;
            cam.setZoom(D * 1.035);
            this.tweens.add({ targets: cam, zoom: D, duration: 420, ease: 'Cubic.easeOut', onComplete: () => cam.setZoom(D) });
        }
    }

    protected addSpot (spot: PlaceSpot): void
    {
        this.spots.set(spot.place.id, spot);
    }

    /** A looping decorative tween that pauses (and resets) when effects are reduced. */
    protected addAmbient (config: Types.Tweens.TweenBuilderConfig): Tweens.Tween
    {
        const tween = this.tweens.add(config);
        this.ambient.push(tween);
        if (this.reduced) { tween.pause(); tween.seek(0); }
        return tween;
    }

    protected addEmitter (emitter: GameObjects.Particles.ParticleEmitter): GameObjects.Particles.ParticleEmitter
    {
        this.emitters.push(emitter);
        if (this.reduced) emitter.stop();
        return emitter;
    }

    /** MUSEA's hologram talks while a guide message is shown. */
    protected onGuide (_has: boolean): void { /* optional */ }

    protected onSettings (s: Settings): void
    {
        this.player?.setAvatar(s.avatar);
        this.prompt?.setScale(s.textScale >= 1.5 ? 2 : 1);
        if (s.reducedEffects !== this.reduced)
        {
            this.reduced = s.reducedEffects;
            for (const t of this.ambient)
            {
                if (this.reduced) { t.seek(0); t.pause(); }
                else t.resume();
            }
            for (const e of this.emitters)
            {
                if (this.reduced) { e.stop(); e.killAll(); }
                else e.start();
            }
        }
    }

    private onKey (e: KeyboardEvent): void
    {
        if (this.leaving) return;
        const k = e.key.toLowerCase();
        if ((k === 'e' || k === 'enter' || k === ' ') && !e.repeat) { this.interact(); return; }
        if (e.repeat) return;
        const cmd = COMMAND_KEYS[k];
        if (cmd) { e.preventDefault(); EventBus.emit('game:command', cmd); return; }
        const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
        if (digit) this.onDigit(Number(digit[1]));
    }

    /** Gamepad buttons (standard mapping): A interact, B hall, X dice, Y list, Back help, Start pause. */
    private onPadButton (_pad: unknown, button: { index: number }): void
    {
        if (this.leaving || !gameHasFocus()) return;
        if (button.index === 0) { this.interact(); return; }
        const map: Record<number, GameCommand> = { 1: 'hall', 2: 'dice', 3: 'list', 8: 'help', 9: 'menu' };
        if (map[button.index]) EventBus.emit('game:command', map[button.index]);
    }

    /** Number keys jump to a numbered place (doors in the lobby). */
    protected onDigit (_n: number): void { /* optional */ }

    protected interact (id = this.nearId): void
    {
        if (!id || this.leaving) return;
        EventBus.emit('game:interact', id);
    }

    private onPointer (pointer: Input.Pointer): void
    {
        if (this.leaving) return;
        for (const spot of this.spots.values())
        {
            const h = spot.hit;
            if (pointer.worldX >= h.x && pointer.worldX <= h.x + h.w && pointer.worldY >= h.y && pointer.worldY <= h.y + h.h)
            {
                this.interact(spot.place.id);
                return;
            }
        }
        this.walkTarget = { x: pointer.worldX, y: pointer.worldY };
    }

    protected inputDirection (): { x: number; y: number }
    {
        const k = this.keys;
        let x = 0;
        let y = 0;
        if (k.left.isDown || k.a.isDown || k.q.isDown) x -= 1;
        if (k.right.isDown || k.d.isDown) x += 1;
        if (k.up.isDown || k.w.isDown || k.z.isDown) y -= 1;
        if (k.down.isDown || k.s.isDown) y += 1;
        // Gamepad: left stick with a dead zone, or the d-pad.
        const pad = gameHasFocus() ? this.input.gamepad?.pad1 : undefined;
        if (pad)
        {
            const sx = pad.leftStick.x;
            const sy = pad.leftStick.y;
            if (Math.hypot(sx, sy) > 0.25) { x += sx; y += sy; }
            if (pad.left) x -= 1;
            if (pad.right) x += 1;
            if (pad.up) y -= 1;
            if (pad.down) y += 1;
        }
        // On-screen touch pad.
        x += virtualInput.x;
        y += virtualInput.y;
        return { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
    }

    update (_time: number, delta: number): void
    {
        if (this.leaving || !this.player) return;
        let { x, y } = this.inputDirection();
        if (x !== 0 || y !== 0) this.walkTarget = null;
        else if (this.walkTarget)
        {
            const p = this.playerScreen();
            const dx = this.walkTarget.x - p.x;
            const dy = this.walkTarget.y - p.y;
            if (Math.hypot(dx, dy) < 3) this.walkTarget = null;
            else { x = dx; y = dy; }
        }
        const len = Math.hypot(x, y);
        const run = this.keys.shift.isDown ? 1.7 : 1;
        if (len > 0)
        {
            const nx = x / len;
            const ny = y / len;
            const moved = this.moveBy(nx, ny, (SPEED * run * delta) / 1000);
            if (moved < 0.01 && this.walkTarget) this.walkTarget = null;
            this.player.face(nx, ny);
        }
        else this.player.face(0, 0);
        this.player.setSpeedFactor(run);
        this.updateNear();
    }

    private updateNear (): void
    {
        let best: PlaceSpot | null = null;
        let bestD = Infinity;
        for (const spot of this.spots.values())
        {
            const d = spot.distance();
            if (d <= spot.reach && d < bestD) { best = spot; bestD = d; }
        }
        const id = best?.place.id ?? null;
        if (id !== this.nearId)
        {
            const previous = this.nearId;
            this.nearId = id;
            EventBus.emit('game:near', id);
            this.onNear(id, previous);
            this.animatePrompt(id !== null);
        }
        if (best)
        {
            this.prompt.setPosition(Math.round(best.promptX), Math.round(best.promptY));
            const label = best.place.detail && best.place.kind === 'door' ? best.place.detail : best.place.label;
            if (this.promptLabel.text !== label) this.promptLabel.setText(label);
            const k = this.prompt.scaleX;
            const half = (this.promptLabel.width / 2) * k;
            this.promptLabel.x = (PMath.Clamp(best.promptX, half + 2, 640 - half - 2) - best.promptX) / k;
            this.prompt.y = Math.max(Math.round(best.promptY), Math.round(this.promptLabel.height * k + 8 * k));
        }
    }

    /** The key prompt eases in with a small overshoot and fades out; it always ends at rest. */
    private animatePrompt (show: boolean): void
    {
        const k = store.get().settings.textScale >= 1.5 ? 2 : 1;
        this.tweens.killTweensOf(this.prompt);
        if (this.reduced) { this.prompt.setVisible(show).setAlpha(1).setScale(k); return; }
        if (show)
        {
            this.prompt.setVisible(true).setAlpha(0).setScale(k * 0.8);
            this.tweens.add({ targets: this.prompt, alpha: 1, scale: k, duration: 170, ease: 'Back.easeOut', onComplete: () => this.prompt.setAlpha(1).setScale(k) });
        }
        else
        {
            this.tweens.add({ targets: this.prompt, alpha: 0, duration: 120, ease: 'Sine.easeIn', onComplete: () => this.prompt.setVisible(false).setAlpha(1).setScale(k) });
        }
    }

    /** Subclasses react when the visitor approaches or leaves a place (door glow, case lift). */
    protected onNear (_id: string | null, _previous: string | null): void { /* optional */ }

    /** Fade out, then let the caller start the next scene. */
    leave (then: () => void): void
    {
        if (this.leaving) return;
        this.leaving = true;
        if (this.reduced) { then(); return; }
        const cam = this.cameras.main;
        cam.once('camerafadeoutcomplete', then);
        cam.fadeOut(240, 11, 7, 9);
        this.tweens.add({ targets: cam, zoom: D * 1.05, duration: 240, ease: 'Cubic.easeIn' });
    }

    /** Lamp flicker: small random alpha changes, still under reduced effects. */
    protected flicker (target: GameObjects.Components.Alpha & GameObjects.GameObject, base: number): void
    {
        this.time.addEvent({
            delay: 120, loop: true, callback: () => {
                if (this.reduced) { target.setAlpha(base); return; }
                target.setAlpha(base * (Math.random() < 0.06 ? 0.55 : 0.88 + Math.random() * 0.12));
            }
        });
    }
}
