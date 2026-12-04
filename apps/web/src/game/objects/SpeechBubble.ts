import { Geom, type GameObjects, type Scene, type Time, type Tweens } from 'phaser';
import { exhibitsInWing, type Wing } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import { EventBus } from '../EventBus';
import { store } from '../../state/store';

export interface BubbleOptions {
    anchorX: number;
    anchorY: number;
    maxWidth?: number;
    /** Horizontal placement relative to anchorX: centered, leaning left, or leaning right. */
    align?: 'center' | 'left' | 'right';
    depth?: number;
    durationMs?: number;
}

const SCENE_W = 640;
const PAD_X = 8;
const PAD_Y = 6;
const MARGIN = 10;

/**
 * Reusable retro holographic speech bubble rendered directly inside Phaser above MUSEA.
 * Automatically clamps inside the 640×360 stage, points its tail at MUSEA, opens the AI
 * receptionist on click, and honors both `guideEnabled` and `reducedEffects`.
 */
export class SpeechBubble
{
    private scene: Scene;
    private opts: Required<BubbleOptions>;
    private container: GameObjects.Container;
    private bg: GameObjects.Graphics;
    private speaker: GameObjects.Text;
    private body: GameObjects.Text;
    private hint: GameObjects.Text;
    private hitZone: GameObjects.Rectangle;
    private hideTimer: Time.TimerEvent | null = null;
    private activeTween: Tweens.Tween | null = null;
    private visibleState = false;

    constructor (scene: Scene, opts: BubbleOptions)
    {
        this.scene = scene;
        this.opts = {
            anchorX: opts.anchorX,
            anchorY: opts.anchorY,
            maxWidth: opts.maxWidth ?? 206,
            align: opts.align ?? 'center',
            depth: opts.depth ?? 9600,
            durationMs: opts.durationMs ?? 8500
        };

        this.bg = scene.add.graphics();
        this.speaker = scene.add.text(0, 0, 'MUSEA', {
            fontFamily: '"Press Start 2P"',
            fontSize: '7px',
            color: '#78f2eb'
        });
        this.body = scene.add.text(0, 0, '', {
            fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif',
            fontSize: '10px',
            fontStyle: 'bold',
            color: '#fff1d5',
            lineSpacing: 2,
            wordWrap: { width: this.opts.maxWidth - PAD_X * 2, useAdvancedWrap: true }
        });
        this.hint = scene.add.text(0, 0, 'Clique pour discuter ▸', {
            fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif',
            fontSize: '9px',
            color: '#ffd38a'
        });
        this.hitZone = scene.add.rectangle(0, 0, 10, 10, 0x000000, 0).setOrigin(0);
        this.hitZone.setInteractive(new Geom.Rectangle(0, 0, 10, 10), Geom.Rectangle.Contains);
        this.hitZone.input!.cursor = 'pointer';
        this.hitZone.on('pointerdown', (pointer: { event?: { target?: unknown } }, _lx: number, _ly: number, event: { stopPropagation?: () => void }) => {
            if (pointer?.event?.target && pointer.event.target !== this.scene.game.canvas) return;
            event?.stopPropagation?.();
            this.hide(true);
            EventBus.emit('game:interact', 'reception');
        });

        this.container = scene.add.container(0, 0, [this.bg, this.speaker, this.body, this.hint, this.hitZone])
            .setDepth(this.opts.depth)
            .setVisible(false);

        scene.events.once('shutdown', () => this.clearTimers());
        scene.events.once('destroy', () => this.clearTimers());
    }

    isVisible (): boolean
    {
        return this.visibleState;
    }

    show (text: string, durationMs = this.opts.durationMs): void
    {
        const s = store.get();
        if (!s.settings.guideEnabled)
        {
            this.hide(true);
            return;
        }

        this.clearTimers();
        const wrapW = this.opts.maxWidth - PAD_X * 2;
        this.body.setWordWrapWidth(wrapW, true).setText(text);

        const contentW = Math.max(this.speaker.width + 16, this.body.width, this.hint.width);
        const boxW = Math.min(this.opts.maxWidth, Math.max(124, Math.ceil(contentW) + PAD_X * 2));
        const speakerH = Math.ceil(this.speaker.height);
        const bodyH = Math.ceil(this.body.height);
        const hintH = Math.ceil(this.hint.height);
        const boxH = PAD_Y + speakerH + 4 + bodyH + 4 + hintH + PAD_Y;
        const tailH = 7;

        let boxX = this.opts.align === 'left'
            ? this.opts.anchorX - boxW + 22
            : this.opts.align === 'right'
                ? this.opts.anchorX - 22
                : Math.round(this.opts.anchorX - boxW / 2);
        boxX = Math.max(MARGIN, Math.min(SCENE_W - MARGIN - boxW, boxX));

        let boxY = Math.round(this.opts.anchorY - boxH - tailH);
        const tailPointsDown = boxY >= MARGIN;
        if (!tailPointsDown) boxY = MARGIN;

        const tailTipX = Math.max(boxX + 12, Math.min(boxX + boxW - 12, Math.round(this.opts.anchorX)));

        this.bg.clear();
        // Drop shadow
        this.bg.fillStyle(0x000000, 0.55).fillRect(boxX + 2, boxY + 2, boxW, boxH);
        // Dark RPG panel + double cyan/ivory border
        this.bg.fillStyle(0x121016, 0.96).fillRect(boxX, boxY, boxW, boxH);
        this.bg.lineStyle(2, 0x78f2eb, 1).strokeRect(boxX, boxY, boxW, boxH);
        this.bg.lineStyle(1, 0xfff1d5, 0.45).strokeRect(boxX + 2, boxY + 2, boxW - 4, boxH - 4);

        // Downward pixel tail pointing to MUSEA
        if (tailPointsDown)
        {
            const ty = boxY + boxH;
            this.bg.fillStyle(0x121016, 0.96).fillTriangle(tailTipX - 6, ty - 1, tailTipX + 6, ty - 1, tailTipX, ty + tailH);
            this.bg.lineStyle(2, 0x78f2eb, 1)
                .lineBetween(tailTipX - 6, ty, tailTipX, ty + tailH)
                .lineBetween(tailTipX + 6, ty, tailTipX, ty + tailH);
            this.bg.fillStyle(0x121016, 1).fillRect(tailTipX - 4, ty - 2, 8, 3);
        }

        this.speaker.setPosition(boxX + PAD_X, boxY + PAD_Y);
        this.body.setPosition(boxX + PAD_X, boxY + PAD_Y + speakerH + 4);
        this.hint.setPosition(boxX + PAD_X, boxY + PAD_Y + speakerH + 4 + bodyH + 4);

        this.hitZone.setPosition(boxX, boxY).setSize(boxW, boxH);
        if (this.hitZone.input?.hitArea instanceof Geom.Rectangle)
        {
            this.hitZone.input.hitArea.setSize(boxW, boxH);
        }

        this.visibleState = true;
        this.container.setVisible(true);

        if (s.settings.reducedEffects)
        {
            this.container.setAlpha(1).setY(0);
        }
        else
        {
            this.container.setAlpha(0).setY(4);
            this.activeTween = this.scene.tweens.add({
                targets: this.container,
                alpha: 1,
                y: 0,
                duration: 220,
                ease: 'Cubic.easeOut'
            });
        }

        if (durationMs > 0)
        {
            this.hideTimer = this.scene.time.delayedCall(durationMs, () => this.hide(false));
        }
    }

    hide (instant = false): void
    {
        this.clearTimers();
        if (!this.visibleState) return;
        const reduced = store.get().settings.reducedEffects;
        if (instant || reduced)
        {
            this.visibleState = false;
            this.container.setVisible(false).setAlpha(0);
            return;
        }
        this.activeTween = this.scene.tweens.add({
            targets: this.container,
            alpha: 0,
            duration: 240,
            ease: 'Sine.easeIn',
            onComplete: () => {
                this.visibleState = false;
                this.container.setVisible(false);
            }
        });
    }

    private clearTimers (): void
    {
        if (this.hideTimer) { this.hideTimer.remove(false); this.hideTimer = null; }
        if (this.activeTween) { this.activeTween.stop(); this.activeTween = null; }
    }
}

export function lobbyIntroText (from: string | undefined, restoredCount: number): string
{
    const total = catalogue.exhibits.length;
    if (restoredCount >= total)
    {
        return `Les ${total} souvenirs brillent à nouveau ! Bienvenue au hall de MUSEA 2046.`;
    }
    if (from?.startsWith('/ailes/'))
    {
        return `De retour dans le hall ! Choisis une autre décennie ou viens discuter avec moi.`;
    }
    if (from === '/roulette')
    {
        return `De retour du Salon des Probabilités ! Quelle époque veux-tu explorer maintenant ?`;
    }
    if (restoredCount > 0)
    {
        return `Bon retour au hall ! Tu as déjà restauré ${restoredCount}/${total} souvenirs imaginés.`;
    }
    return `Bienvenue à MUSEA 2046 ! Choisis une porte temporelle ou viens me parler.`;
}

const WING_INTROS: Record<Wing['id'], string> = {
    '2006-2015': 'Aile 2006–2015 · Le monde connecté ! Découvre ses vitrines ou l’ordinateur rétro D-Studio.',
    '2016-2025': 'Aile 2016–2025 · La décennie de l’accélération ! Explore ses souvenirs et le terminal des années.',
    '2026-2035': 'Aile 2026–2035 · Humains et nouvelles frontières ! Restaure une plaque pour gagner un jeton Mémoire.',
    '2036-2046': 'Aile 2036–2046 · Vers de nouveaux horizons ! Découvre ce que nos futurs pourraient préserver.'
};

export function wingIntroText (wing: Wing, galleryIndex: number, galleryTotal: number, restored: readonly string[]): string
{
    const items = exhibitsInWing(catalogue, wing.id);
    const allRestored = items.length > 0 && items.every((e) => restored.includes(e.id));
    if (allRestored)
    {
        return `Bravo, toute l’aile ${wing.from}–${wing.to} est restaurée ! Tu peux relire les plaques ou changer d’époque.`;
    }
    if (galleryTotal > 1 && galleryIndex > 0)
    {
        return `Salle ${galleryIndex + 1}/${galleryTotal} · Aile ${wing.from}–${wing.to} : d’autres souvenirs imaginés t’attendent ici !`;
    }
    return WING_INTROS[wing.id];
}

export function rouletteIntroText (balance: number): string
{
    if (balance > 0)
    {
        return `Bienvenue au Salon ! Tu as ${balance} jeton${balance > 1 ? 's' : ''} pour la Roulette, et la Roue du Confort est gratuite.`;
    }
    return `Bienvenue au Salon ! La Roue du Confort est gratuite ; restaure une plaque pour un jeton de Roulette.`;
}
