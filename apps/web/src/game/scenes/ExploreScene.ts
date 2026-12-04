import { Input, Math as PMath, type GameObjects } from 'phaser';
import { EventBus } from '../EventBus';
import { Player } from '../objects/Player';
import { type State } from '../../state/store';
import type { Place } from '../../places';

import { MuseumScene } from './MuseumScene';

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
export abstract class ExploreScene extends MuseumScene
{
    protected player!: Player;
    protected spots = new Map<string, PlaceSpot>();
    protected nearId: string | null = null;
    private keys!: Record<string, Input.Keyboard.Key>;
    private prompt!: GameObjects.Container;
    private promptLabel!: GameObjects.Text;
    private walkTarget: { x: number; y: number } | null = null;
    private hover!: GameObjects.Text;
    private destination!: GameObjects.Ellipse;
    private hovered: PlaceSpot | undefined;

    /** Move the player along a normalised screen direction. Returns the distance actually moved. */
    protected abstract moveBy (sx: number, sy: number, dist: number): number;
    protected abstract playerScreen (): { x: number; y: number };

    protected setupExplore (): void
    {
        this.setupScene();
        this.spots.clear();
        this.nearId = null;
        this.walkTarget = null;
        this.hovered = undefined;

        const kb = this.input.keyboard!;
        this.keys = kb.addKeys({
            up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT',
            w: 'W', z: 'Z', a: 'A', q: 'Q', s: 'S', d: 'D', shift: 'SHIFT'
        }, false) as Record<string, Input.Keyboard.Key>;

        this.input.on('pointerdown', this.onPointer, this);
        this.input.on('pointermove', this.onHover, this);
        this.input.on('gameout', this.clearHover, this);
        this.hover = this.add.text(0, 0, '', {
            fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#78f2eb',
            backgroundColor: '#121016', padding: { x: 5, y: 4 }, wordWrap: { width: 250 }
        }).setOrigin(0.5, 1).setDepth(10001).setVisible(false);
        this.destination = this.add.ellipse(0, 0, 16, 8)
            .setStrokeStyle(1, 0x78f2eb).setDepth(10).setVisible(false);

        const key = this.add.image(0, 0, 'keycap');
        const letter = this.add.text(0, -1, 'E', { fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#78f2eb' }).setOrigin(0.5);
        this.promptLabel = this.add.text(0, -14, '', {
            fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#fff1d5', backgroundColor: '#121016', padding: { x: 4, y: 3 }
        }).setOrigin(0.5, 1);
        this.prompt = this.add.container(0, 0, [this.promptLabel, key, letter]).setDepth(10000).setVisible(false);
        this.addAmbient({ targets: [key, letter], y: '-=2', duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

        this.events.once('shutdown', () => {
            this.input.off('pointerdown', this.onPointer, this);
            this.input.off('pointermove', this.onHover, this);
            this.input.off('gameout', this.clearHover, this);
            if (this.game.canvas) this.game.canvas.style.cursor = '';
            EventBus.emit('game:near', null);
        });
    }

    protected addSpot (spot: PlaceSpot): void
    {
        this.spots.set(spot.place.id, spot);
    }

    protected onStore (state: State): void
    {
        const changed = this.reduced !== state.settings.reducedEffects;
        super.onStore(state);
        if (changed && this.reduced)
        {
            this.tweens.killTweensOf(this.destination);
            this.destination.setVisible(false);
        }
    }

    protected onOtherKey (event: KeyboardEvent): void
    {
        const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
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
        const spot = this.spotAt(pointer);
        if (spot)
        {
            this.walkTarget = null;
            this.interact(spot.place.id);
            return;
        }
        const { worldX: x, worldY: y } = pointer;
        this.walkTarget = { x, y };
        if (this.reduced) return;
        this.tweens.killTweensOf(this.destination);
        this.destination.setPosition(x, y).setScale(0.7).setAlpha(1).setVisible(true);
        this.tweens.add({
            targets: this.destination, scale: 1.5, alpha: 0, duration: 350, ease: 'Quad.easeOut',
            onComplete: () => { this.destination.setVisible(false); }
        });
    }

    private spotAt (pointer: Input.Pointer): PlaceSpot | undefined
    {
        return [...this.spots.values()].reverse().find(({ hit: h }) =>
            pointer.worldX >= h.x && pointer.worldX <= h.x + h.w && pointer.worldY >= h.y && pointer.worldY <= h.y + h.h);
    }

    private clearHover (): void
    {
        if (!this.hovered) return;
        this.hovered = undefined;
        this.hover.setVisible(false);
        this.game.canvas.style.cursor = '';
    }

    private onHover (pointer: Input.Pointer): void
    {
        if (this.leaving) return;
        const spot = this.spotAt(pointer);
        if (spot === this.hovered) return;
        if (!spot) { this.clearHover(); return; }
        this.hovered = spot;
        this.game.canvas.style.cursor = 'pointer';
        this.hover.setText(spot.place.label).setVisible(true);
        const half = this.hover.width / 2 + 2;
        this.hover.setPosition(PMath.Clamp(spot.promptX, half, 640 - half), Math.max(spot.promptY - 12, this.hover.height + 2));
    }

    protected inputDirection (): { x: number; y: number }
    {
        if (document.activeElement !== this.game.canvas.parentElement) return { x: 0, y: 0 };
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
