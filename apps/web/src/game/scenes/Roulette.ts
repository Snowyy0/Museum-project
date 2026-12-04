import { Scene, BlendModes, type GameObjects } from 'phaser';
import { catalogue } from '@musea/shared/content';
import { EventBus } from '../EventBus';
import { STR } from '../strings';
import { gameHasFocus } from '../virtualInput';
import { store, onState, type SpinResult, type Rarity, type Settings } from '../../state/store';
import { feedback, pop, type FeedbackEvent } from '../feedback';
import { COMMAND_KEYS, type GameCommand } from './ExploreScene';
import { drawWheel } from '../art/props';
import { currentOdds } from '../../api/visitApi';
import { coinRain } from '../effects';
import { WINGS } from '@musea/shared';

const CENTER = { x: 320, y: 150 };
const RARITY_COLOR: Record<Rarity, number> = { commune: 0xfff1d5, rare: 0x78f2eb, legendaire: 0xffd38a };
const RARITY_LABEL: Record<Rarity, string> = STR.rarity;

/** Salon des Probabilités: the Roulette du Temps wheel, the token stack and the card reveal. */
export class Roulette extends Scene
{
    private wheel!: GameObjects.Image;
    private bulbs: GameObjects.Image[] = [];
    private tokens: GameObjects.Image[] = [];
    private tokenText!: GameObjects.Text;
    private card!: GameObjects.Container;
    private bluffCard!: GameObjects.Container;
    private croupier!: GameObjects.Sprite;
    private oddsKey = '';
    private spinning = false;
    private chase = 0;
    private chaseSpeed = 1;
    private reduced = store.get().settings.reducedEffects;
    private jackpotBanner: GameObjects.Text | null = null;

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
        this.add.text(320, 6, STR.salon, { fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#121016' }).setOrigin(0.5, 0).setDepth(5);

        for (const x of [120, 520])
        {
            const g = this.add.image(x, 74, 'glow').setTint(0xffd38a).setAlpha(0.5).setBlendMode(BlendModes.ADD);
            this.time.addEvent({ delay: 140, loop: true, callback: () => g.setAlpha(this.reduced ? 0.5 : 0.42 + Math.random() * 0.15) });
        }

        const halo = this.add.image(CENTER.x, CENTER.y, 'glow').setScale(4.4).setTint(0xb48cff).setAlpha(0.18).setBlendMode(BlendModes.ADD);
        this.tweens.add({ targets: halo, alpha: 0.28, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.oddsKey = '';
        this.wheel = this.add.image(CENTER.x, CENTER.y, 'wheel');
        this.redrawWheel();
        for (let i = 0; i < 24; i++)
        {
            const a = (i / 24) * Math.PI * 2;
            this.bulbs.push(this.add.image(CENTER.x + Math.cos(a) * 121, CENTER.y + Math.sin(a) * 121, 'bulb').setTint(0xffd38a));
        }
        this.add.image(CENTER.x, CENTER.y - 124, 'pointer').setOrigin(0.5, 0).setDepth(10);
        this.time.addEvent({ delay: 60, loop: true, callback: () => this.updateBulbs() });

        // Token stack: one chip per Mémoire token.
        this.add.text(96, 210, STR.tokens, { fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#ffd38a' }).setOrigin(0.5);
        this.tokenText = this.add.text(96, 272, '', { fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#fff1d5' }).setOrigin(0.5);

        this.card = this.add.container(540, 160).setVisible(false).setDepth(20);
        this.bluffCard = this.add.container(450, 300).setVisible(false).setDepth(25);

        // Le Croupier, the AI that personalises the wheel and bluffs at the card table.
        this.croupier = this.add.sprite(196, 290, 'croupier', '0').setOrigin(0.5, 1).setScale(1.5).setDepth(15);
        this.croupier.play('croupier-idle');
        const cGlow = this.add.image(196, 262, 'glow').setScale(0.9, 1.4).setTint(0xffd38a).setAlpha(0.25).setBlendMode(BlendModes.ADD).setDepth(14);
        if (!this.reduced)
        {
            this.tweens.add({ targets: this.croupier, y: 286, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            this.tweens.add({ targets: cGlow, alpha: 0.4, duration: 1100, yoyo: true, repeat: -1 });
        }
        this.add.text(196, 302, STR.croupier, { fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#ffd38a', backgroundColor: '#121016', padding: { x: 3, y: 2 } }).setOrigin(0.5, 0).setDepth(16);
        this.add.text(540, 236, STR.salonKeys, {
            fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#d9c7a6', backgroundColor: '#121016', padding: { x: 4, y: 4 }, lineSpacing: 4
        }).setOrigin(0.5, 0).setDepth(16);

        const kb = this.input.keyboard!;
        kb.addCapture('SPACE,ENTER');
        kb.on('keydown', this.onKey, this);
        this.input.gamepad?.on('down', this.onPadButton, this);
        this.wheel.setInteractive({ useHandCursor: true }).on('pointerdown', () => EventBus.emit('game:interact', 'spin'));
        EventBus.on('react:spin', this.spin, this);
        EventBus.on('react:bluff-deal', this.dealBluff, this);
        EventBus.on('react:bluff-reveal', this.revealBluff, this);
        const rain = (): void => { feedback(this, 'coin_rain'); coinRain(this, this.reduced); };
        const onFeedback = (event: FeedbackEvent): void => feedback(this, event);
        EventBus.on('react:coin-rain', rain);
        EventBus.on('react:feedback', onFeedback);
        // HUD driven by explicit events; the initial value is set once below.
        const offs = [
            onState('state:balance_changed', (balance: number) => this.setTokens(balance, true)),
            onState('state:settings_changed', (st: Settings) => { this.reduced = st.reducedEffects; }),
            onState('state:odds_changed', () => { if (!this.spinning) this.redrawWheel(); })
        ];
        this.events.once('shutdown', () => {
            EventBus.off('react:spin', this.spin, this);
            EventBus.off('react:bluff-deal', this.dealBluff, this);
            EventBus.off('react:bluff-reveal', this.revealBluff, this);
            EventBus.off('react:coin-rain', rain);
            EventBus.off('react:feedback', onFeedback);
            kb.off('keydown', this.onKey, this);
            this.input.gamepad?.off('down', this.onPadButton, this);
            offs.forEach((o) => o());
        });
        this.jackpotBanner = null;
        this.setTokens(store.get().balance, false);
        this.cameras.main.fadeIn(this.reduced ? 0 : 280, 11, 7, 9);
        EventBus.emit('game:scene', 'Roulette');
    }

    /** Gamepad: A spin, X new deal, LB « vrai », RB « bluff », B hall, Back help, Start pause. */
    private onPadButton (_pad: unknown, button: { index: number }): void
    {
        if (!gameHasFocus()) return;
        if (button.index === 0) { EventBus.emit('game:interact', 'spin'); return; }
        const map: Record<number, GameCommand> = { 1: 'hall', 2: 'bluff-deal', 4: 'bluff-true', 5: 'bluff-false', 8: 'help', 9: 'menu' };
        if (map[button.index]) EventBus.emit('game:command', map[button.index]);
    }

    private onKey (e: KeyboardEvent): void
    {
        if (e.repeat) return;
        const k = e.key.toLowerCase();
        if (k === ' ' || k === 'enter' || k === 'e') { EventBus.emit('game:interact', 'spin'); return; }
        const casino: Record<string, GameCommand> = { n: 'bluff-deal', v: 'bluff-true', b: 'bluff-false' };
        const cmd = casino[k] ?? COMMAND_KEYS[k];
        if (cmd) { e.preventDefault(); EventBus.emit('game:command', cmd); }
    }

    /** Token stack HUD: one chip per Mémoire token, new chips drop in and land exactly on their slot. */
    private setTokens (balance: number, animate: boolean): void
    {
        const n = Math.min(balance, 12);
        while (this.tokens.length > n) { const chip = this.tokens.pop()!; this.tweens.killTweensOf(chip); chip.destroy(); }
        while (this.tokens.length < n)
        {
            const i = this.tokens.length;
            const restY = 256 - i * 3;
            const chip = this.add.image(96, restY, 'token').setDepth(i);
            if (animate && !this.reduced)
            {
                chip.y = restY - 20;
                this.tweens.add({ targets: chip, y: restY, duration: 260, ease: 'Bounce.easeOut', onComplete: () => { chip.y = restY; } });
            }
            this.tokens.push(chip);
        }
        this.tokenText.setText(`× ${balance}`);
        if (animate) feedback(this, 'chip');
    }

    /** The wheel is redrawn from the Croupier's current odds, so slice sizes are the real probabilities. */
    private redrawWheel (odds: ReadonlyArray<{ wingId: string; p: number }> = currentOdds()): void
    {
        const key = odds.map((o) => o.p.toFixed(4)).join('|');
        if (key === this.oddsKey || !this.wheel) return;
        this.oddsKey = key;
        drawWheel(this, 'wheel-live', odds);
        this.wheel.setTexture('wheel-live');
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
        this.redrawWheel(result.odds);
        this.croupier.play('croupier-deal');
        this.tweens.killTweensOf(this.wheel);
        this.jackpotBanner?.destroy();
        this.jackpotBanner = null;
        const current = ((this.wheel.angle % 360) + 360) % 360;
        const targetMod = ((-result.angle % 360) + 360) % 360;
        const delta = ((targetMod - current + 360) % 360) + (this.reduced ? 0 : 360 * 5);
        const start = this.wheel.angle;
        let lastTick = Math.floor(start / 45);
        this.chaseSpeed = 3;
        this.tweens.add({
            targets: this.wheel,
            angle: start + delta,
            duration: this.reduced ? 500 : 4200,
            ease: 'Cubic.easeOut',
            onUpdate: () => {
                const tick = Math.floor(this.wheel.angle / 30);
                if (tick !== lastTick) { lastTick = tick; feedback(this, 'tick'); }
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
        this.tweens.killTweensOf(this.card);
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
            EventBus.emit('game:spin-done', result.operationId);
            this.spinning = false;
            feedback(this, result.rarity === 'legendaire' ? 'card_legendary' : 'card_revealed', {
                x: 540, y: 160, tint: [color, 0xffd38a, 0xb48cff], number: result.rarity === 'legendaire' ? STR.legendaryPop : undefined,
                reducedLabel: RARITY_LABEL[result.rarity]
            });
            if (result.jackpot) this.jackpot(result.jackpot);
            this.redrawWheel();
        };
        if (this.reduced) { face(); return; }
        this.tweens.add({
            targets: this.card, scaleX: 1, scaleY: 1, duration: 280, ease: 'Back.easeOut',
            onComplete: () => this.tweens.add({
                targets: this.card, scaleX: 0, duration: 140, ease: 'Sine.easeIn',
                onComplete: () => { face(); this.tweens.add({ targets: this.card, scaleX: 1, duration: 160, ease: 'Sine.easeOut', onComplete: () => this.card.setScale(1) }); }
            })
        });
    }

    /** Finishing a round (a full wing set): the strongest response, through the large feedback tier. */
    private jackpot (wingId: string): void
    {
        const wing = WINGS.find((w) => w.id === wingId);
        this.jackpotBanner?.destroy();
        const banner = this.add.text(320, 150, STR.jackpot(wing ? `${wing.from}–${wing.to}` : ''), {
            fontFamily: '"Press Start 2P"', fontSize: '16px', color: '#ffd38a', align: 'center', backgroundColor: '#121016', padding: { x: 8, y: 8 }
        }).setOrigin(0.5).setDepth(40);
        this.jackpotBanner = banner;
        feedback(this, 'jackpot', { x: 320, y: 150, tint: [0xffd38a, 0xfff1d5], number: STR.plusToken });
        coinRain(this, this.reduced, 40);
        // Under reduced effects the banner is the persistent label: it stays until the next spin.
        if (this.reduced) return;
        pop(this, banner);
        this.time.delayedCall(2600, () => { if (this.jackpotBanner === banner) { banner.destroy(); this.jackpotBanner = null; } });
    }

    /** Vrai ou Bluff: the Croupier deals a face-down card on the table. Ends exactly at its rest pose. */
    dealBluff (): void
    {
        const rest = { x: 450, y: 300 };
        this.tweens.killTweensOf(this.bluffCard);
        this.bluffCard.removeAll(true).setVisible(true).setPosition(rest.x, rest.y).setAngle(0).setScale(1);
        this.bluffCard.add(this.add.image(0, 0, 'card-back').setScale(1.2));
        this.croupier.play('croupier-shuffle');
        feedback(this, 'card_dealt');
        if (this.reduced) return;
        this.bluffCard.setPosition(200, 270).setAngle(-30).setScale(0.6);
        this.tweens.add({
            targets: this.bluffCard, x: rest.x, y: rest.y, angle: 0, scale: 1, duration: 420, ease: 'Cubic.easeOut',
            onComplete: () => this.bluffCard.setPosition(rest.x, rest.y).setAngle(0).setScale(1)
        });
    }

    /** Flip the bluff card: VRAI or BLUFF, with a ✓/✗ mark and the stake result in text, not colour alone. */
    revealBluff (r: { truth: boolean; correct: boolean; staked: boolean }): void
    {
        this.tweens.killTweensOf(this.bluffCard);
        this.bluffCard.setPosition(450, 300).setAngle(0).setScale(1);
        const face = (): void => {
            this.bluffCard.removeAll(true);
            const ring = r.correct ? 0x9ff0b8 : 0xffaa9f;
            const g = this.add.graphics();
            g.fillStyle(ring).fillRect(-27, -36, 54, 72);
            g.fillStyle(0x121016).fillRect(-24, -33, 48, 66);
            const label = this.add.text(0, -12, r.truth ? STR.truth : STR.bluff, { fontFamily: '"Press Start 2P"', fontSize: '8px', color: r.truth ? '#9ff0b8' : '#ffaa9f' }).setOrigin(0.5);
            const mark = this.add.text(0, 4, r.correct ? STR.won : STR.lost, { fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#fff1d5' }).setOrigin(0.5);
            const stake = this.add.text(0, 20, r.staked ? (r.correct ? '+1' : '-1') : '—', { fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#ffd38a' }).setOrigin(0.5);
            this.bluffCard.add([g, label, mark, stake]);
            this.croupier.play('croupier-deal');
            feedback(this, r.correct ? 'bluff_won' : 'bluff_lost', {
                x: 450, y: 290, tint: r.correct ? [0x9ff0b8, 0xffd38a] : [0xffaa9f], number: r.staked ? (r.correct ? STR.plusToken : STR.minusToken) : undefined,
                reducedLabel: r.correct ? STR.won : STR.lost
            });
        };
        if (this.reduced) { face(); return; }
        this.tweens.add({
            targets: this.bluffCard, scaleX: 0, duration: 130, ease: 'Sine.easeIn',
            onComplete: () => {
                face();
                this.tweens.add({ targets: this.bluffCard, scaleX: 1, duration: 150, ease: 'Sine.easeOut', onComplete: () => this.bluffCard.setScale(1) });
            }
        });
    }

    leave (then: () => void): void
    {
        if (this.reduced) { then(); return; }
        this.cameras.main.once('camerafadeoutcomplete', then);
        this.cameras.main.fadeOut(220, 11, 7, 9);
    }
}
