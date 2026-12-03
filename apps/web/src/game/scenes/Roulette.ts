import { Scene, BlendModes, type GameObjects } from 'phaser';
import { catalogue } from '@musea/shared/content';
import { EventBus } from '../EventBus';
import { store, type SpinResult, type State, type Rarity } from '../../state/store';
import { sfx } from '../../sfx';
import type { GameCommand } from './ExploreScene';

const CENTER = { x: 320, y: 150 };
const RARITY_COLOR: Record<Rarity, number> = { commune: 0xfff1d5, rare: 0x78f2eb, legendaire: 0xffd38a };
const RARITY_LABEL: Record<Rarity, string> = { commune: 'COMMUNE', rare: 'RARE', legendaire: 'LÉGENDAIRE' };

/** Salon des Probabilités: the Roulette du Temps wheel, the token stack and the card reveal. */
export class Roulette extends Scene
{
    private wheel!: GameObjects.Image;
    private bulbs: GameObjects.Image[] = [];
    private tokens: GameObjects.Image[] = [];
    private tokenText!: GameObjects.Text;
    private card!: GameObjects.Container;
    private spinning = false;
    private chase = 0;
    private chaseSpeed = 1;
    private reduced = store.get().settings.reducedEffects;
    private unsubscribe: (() => void) | null = null;

    constructor ()
    {
        super('Roulette');
    }

    create (): void
    {
        this.spinning = false;
        this.bulbs = [];
        this.tokens = [];
        this.reduced = store.get().settings.reducedEffects;
        this.add.image(0, 0, 'roulette-bg').setOrigin(0);
        this.add.text(320, 6, 'SALON DES PROBABILITÉS', { fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#121016' }).setOrigin(0.5, 0).setDepth(5);

        for (const x of [120, 520])
        {
            const g = this.add.image(x, 74, 'glow').setTint(0xffd38a).setAlpha(0.5).setBlendMode(BlendModes.ADD);
            this.time.addEvent({ delay: 140, loop: true, callback: () => g.setAlpha(this.reduced ? 0.5 : 0.42 + Math.random() * 0.15) });
        }

        const halo = this.add.image(CENTER.x, CENTER.y, 'glow').setScale(4.4).setTint(0xb48cff).setAlpha(0.18).setBlendMode(BlendModes.ADD);
        this.tweens.add({ targets: halo, alpha: 0.28, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.wheel = this.add.image(CENTER.x, CENTER.y, 'wheel');
        for (let i = 0; i < 24; i++)
        {
            const a = (i / 24) * Math.PI * 2;
            this.bulbs.push(this.add.image(CENTER.x + Math.cos(a) * 121, CENTER.y + Math.sin(a) * 121, 'bulb').setTint(0xffd38a));
        }
        this.add.image(CENTER.x, CENTER.y - 124, 'pointer').setOrigin(0.5, 0).setDepth(10);
        this.time.addEvent({ delay: 60, loop: true, callback: () => this.updateBulbs() });

        // Token stack: one chip per Mémoire token.
        this.add.text(96, 210, 'JETONS', { fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#ffd38a' }).setOrigin(0.5);
        this.tokenText = this.add.text(96, 272, '', { fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#fff1d5' }).setOrigin(0.5);

        this.card = this.add.container(540, 160).setVisible(false).setDepth(20);
        this.add.text(320, 330, 'ESPACE : LANCER · H : HALL · ÉCHAP : MENU', { fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#d9c7a6' }).setOrigin(0.5);

        const kb = this.input.keyboard!;
        kb.addCapture('SPACE,ENTER');
        kb.on('keydown', this.onKey, this);
        this.wheel.setInteractive({ useHandCursor: true }).on('pointerdown', () => EventBus.emit('game:interact', 'spin'));
        EventBus.on('react:spin', this.spin, this);
        this.unsubscribe = store.subscribe(() => this.onStore(store.get()));
        this.events.once('shutdown', () => {
            EventBus.off('react:spin', this.spin, this);
            kb.off('keydown', this.onKey, this);
            this.unsubscribe?.();
        });
        this.onStore(store.get());
        this.cameras.main.fadeIn(this.reduced ? 0 : 280, 11, 7, 9);
        EventBus.emit('game:scene', 'Roulette');
    }

    private onKey (e: KeyboardEvent): void
    {
        if (e.repeat) return;
        const k = e.key.toLowerCase();
        if (k === ' ' || k === 'enter' || k === 'e') { EventBus.emit('game:interact', 'spin'); return; }
        const commands: Record<string, GameCommand> = { escape: 'menu', p: 'menu', l: 'list', g: 'guide-toggle', m: 'sound-toggle', h: 'hall', k: 'help', '?': 'help' };
        if (commands[k]) { e.preventDefault(); EventBus.emit('game:command', commands[k]); }
    }

    private onStore (s: State): void
    {
        this.reduced = s.settings.reducedEffects;
        const n = Math.min(s.balance, 12);
        while (this.tokens.length > n) this.tokens.pop()!.destroy();
        while (this.tokens.length < n)
        {
            const i = this.tokens.length;
            const chip = this.add.image(96, 256 - i * 3, 'token').setDepth(i);
            if (!this.reduced) { chip.y -= 20; this.tweens.add({ targets: chip, y: 256 - i * 3, duration: 260, ease: 'Bounce.easeOut' }); }
            this.tokens.push(chip);
        }
        this.tokenText.setText(`× ${s.balance}`);
    }

    private updateBulbs (): void
    {
        this.chase = (this.chase + this.chaseSpeed) % 24;
        this.bulbs.forEach((b, i) => {
            const lit = this.reduced ? true : (i + Math.floor(this.chase)) % 4 === 0;
            b.setAlpha(lit ? 1 : 0.3);
        });
    }

    /** Animate a spin the server (stand-in) has already decided, then reveal the card. */
    spin (result: SpinResult): void
    {
        if (this.spinning) return;
        this.spinning = true;
        this.card.setVisible(false);
        const current = ((this.wheel.angle % 360) + 360) % 360;
        const targetMod = ((-result.segment * 45) % 360 + 360) % 360;
        const jitter = (Math.random() - 0.5) * 24;
        const delta = ((targetMod - current + 360) % 360) + (this.reduced ? 0 : 360 * 5) + jitter;
        const start = this.wheel.angle;
        let lastTick = Math.floor(start / 45);
        this.chaseSpeed = 3;
        this.tweens.add({
            targets: this.wheel,
            angle: start + delta,
            duration: this.reduced ? 500 : 4200,
            ease: 'Cubic.easeOut',
            onUpdate: () => {
                const tick = Math.floor((this.wheel.angle + 22.5) / 45);
                if (tick !== lastTick) { lastTick = tick; sfx.tick(); }
            },
            onComplete: () => {
                this.chaseSpeed = 1;
                this.reveal(result);
            }
        });
    }

    private reveal (result: SpinResult): void
    {
        const exhibit = catalogue.byId.get(result.exhibitId);
        if (!exhibit) { this.spinning = false; return; }
        this.card.removeAll(true);
        const back = this.add.image(0, 0, 'card-back').setScale(2);
        this.card.add(back).setVisible(true).setScale(this.reduced ? 1 : 0.2, this.reduced ? 1 : 0.2).setAlpha(1);
        const face = (): void => {
            this.card.removeAll(true);
            const color = RARITY_COLOR[result.rarity];
            const g = this.add.graphics();
            g.fillStyle(color).fillRect(-44, -60, 88, 120);
            g.fillStyle(0x121016).fillRect(-41, -57, 82, 114);
            g.lineStyle(1, color).strokeRect(-37, -53, 74, 72);
            const art = this.add.image(0, -17, `art-${exhibit.art}`).setScale(2.5);
            const year = this.add.text(0, 30, String(exhibit.year), { fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#fff1d5' }).setOrigin(0.5);
            const rar = this.add.text(0, 46, RARITY_LABEL[result.rarity], { fontFamily: '"Press Start 2P"', fontSize: '8px', color: `#${color.toString(16)}` }).setOrigin(0.5);
            this.card.add([g, art, year, rar]);
            sfx.reveal();
            EventBus.emit('game:spin-done', result.operationId);
            this.spinning = false;
            if (!this.reduced)
            {
                const confetti = this.add.particles(540, 100, 'confetti', {
                    speed: { min: 60, max: 160 }, angle: { min: 200, max: 340 }, gravityY: 220, lifespan: 1400,
                    rotate: { min: 0, max: 360 }, tint: [0xffd38a, 0xb48cff, 0x78f2eb, 0xff8fb1], emitting: false
                }).setDepth(30);
                confetti.explode(result.rarity === 'legendaire' ? 60 : 30);
                this.time.delayedCall(1600, () => confetti.destroy());
                if (result.rarity === 'legendaire') this.cameras.main.flash(200, 255, 211, 138, false);
            }
        };
        if (this.reduced) { face(); return; }
        this.tweens.add({
            targets: this.card, scaleX: 1, scaleY: 1, duration: 280, ease: 'Back.easeOut',
            onComplete: () => this.tweens.add({
                targets: this.card, scaleX: 0, duration: 140, ease: 'Sine.easeIn',
                onComplete: () => { face(); this.tweens.add({ targets: this.card, scaleX: 1, duration: 160, ease: 'Sine.easeOut' }); }
            })
        });
    }

    leave (then: () => void): void
    {
        if (this.reduced) { then(); return; }
        this.cameras.main.once('camerafadeoutcomplete', then);
        this.cameras.main.fadeOut(220, 11, 7, 9);
    }
}
