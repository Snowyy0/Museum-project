import { Scene, Input, Math as PMath, type GameObjects, type Tweens, type Types } from 'phaser';
import { EventBus } from '../EventBus';
import { Player } from '../objects/Player';
import { store, type State } from '../../state/store';
import type { Place } from '../../places';
import { coinRain } from '../effects';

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
    private unsubscribe: (() => void) | null = null;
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

        const key = this.add.image(0, 0, 'keycap');
        const letter = this.add.text(0, -1, 'E', { fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#78f2eb' }).setOrigin(0.5);
        this.promptLabel = this.add.text(0, -14, '', {
            fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#fff1d5', backgroundColor: '#121016', padding: { x: 4, y: 3 }
        }).setOrigin(0.5, 1);
        this.prompt = this.add.container(0, 0, [this.promptLabel, key, letter]).setDepth(10000).setVisible(false);
        this.addAmbient({ targets: [key, letter], y: '-=2', duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

        this.unsubscribe = store.subscribe(() => this.onStore(store.get()));
        const rain = (): void => coinRain(this, this.reduced);
        EventBus.on('react:coin-rain', rain);
        this.events.once('shutdown', () => EventBus.off('react:coin-rain', rain));
        this.events.once('shutdown', () => {
            this.unsubscribe?.();
            this.input.keyboard?.off('keydown', this.onKey, this);
            this.input.off('pointerdown', this.onPointer, this);
            EventBus.emit('game:near', null);
        });
        this.cameras.main.fadeIn(this.reduced ? 0 : 280, 11, 7, 9);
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

    protected onStore (s: State): void
    {
        this.player?.setAvatar(s.settings.avatar);
        if (s.settings.reducedEffects !== this.reduced)
        {
            this.reduced = s.settings.reducedEffects;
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
        return { x, y };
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
            this.nearId = id;
            EventBus.emit('game:near', id);
        }
        if (best)
        {
            this.prompt.setVisible(true).setPosition(Math.round(best.promptX), Math.round(best.promptY));
            const label = best.place.detail && best.place.kind === 'door' ? best.place.detail : best.place.label;
            if (this.promptLabel.text !== label) this.promptLabel.setText(label);
            const half = this.promptLabel.width / 2;
            this.promptLabel.x = PMath.Clamp(best.promptX, half + 2, 640 - half - 2) - best.promptX;
        }
        else this.prompt.setVisible(false);
    }

    /** Fade out, then let the caller start the next scene. */
    leave (then: () => void): void
    {
        if (this.leaving) return;
        this.leaving = true;
        if (this.reduced) { then(); return; }
        this.cameras.main.once('camerafadeoutcomplete', then);
        this.cameras.main.fadeOut(220, 11, 7, 9);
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
