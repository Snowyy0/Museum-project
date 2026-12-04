import { BlendModes, Geom, type GameObjects } from 'phaser';
import { catalogue } from '@musea/shared/content';
import { WINGS } from '@musea/shared';
import { EventBus } from '../game/EventBus';
import { MuseumScene } from '../game/scenes/MuseumScene';
import { SpeechBubble, rouletteIntroText } from '../game/objects/SpeechBubble';
import { store, type State, type Rarity } from '../state/store';
import { pocketAngle, colourOf, announcement, POCKET_DEG, WHEEL_ORDER } from './rules/roulette';
import { TRACK_R, DEFLECT_R, POCKET_R } from './art';
import { casino, available, type SpinResult } from './state';
import { casinoBus } from './bus';
import { feedback, pop, type FeedbackEvent } from './feel';
import { dealBluff, answerBluff, rebet, clearBets } from './actions';
import { spinComfort, comfortProbabilities } from './comfortSpin';
import { comfort, slices, PRESETS, type PresetId } from '../comfort';

const C = { x: 228, y: 172 };
const FONT = '"Press Start 2P"';
const RARITY_COLOR: Record<Rarity, number> = { commune: 0xfff1d5, rare: 0x78f2eb, legendaire: 0xffd38a };
const RARITY_LABEL: Record<Rarity, string> = { commune: 'COMMUNE', rare: 'RARE', legendaire: 'LÉGENDAIRE' };
const COLOUR_HEX = { rouge: '#ff6b7a', noir: '#fff1d5', vert: '#7fe0a0' } as const;
const IDLE_SPEED = 14; // degrees per second, clockwise: a real rotor never quite stops between spins
const CASINO_KEYS: Record<string, () => void> = {
    n: dealBluff,
    v: () => void answerBluff(true),
    b: () => void answerBluff(false),
    x: rebet,
    c: clearBets,
    a: () => void spinComfort()
};
const COMFORT = { x: 58, y: 118, r: 36 };

/**
 * Salon des Probabilités: a real single-zero roulette. The rotor turns clockwise, the croupier
 * launches the ball the other way round the track; it slows, falls, kicks off a deflector, rattles
 * over the frets and settles in the pocket the visit API drew. Then the croupier announces the
 * number, rakes the losing chips, pays the winners and the winning number reveals a memory card.
 */
export class CasinoScene extends MuseumScene
{
    private rotor!: GameObjects.Image;
    private ball!: GameObjects.Image;
    private ballShadow!: GameObjects.Ellipse;
    private glow!: GameObjects.Image;
    private tokens: GameObjects.Image[] = [];
    private tokenText!: GameObjects.Text;
    private banner!: GameObjects.Text;
    private history: GameObjects.Text[] = [];
    private card!: GameObjects.Container;
    private bluffCard!: GameObjects.Container;
    private croupier!: GameObjects.Sprite;
    private miniMusea!: GameObjects.Sprite;
    private speechBubble!: SpeechBubble;
    private rotorAngle = 0;
    private restingNumber = 0;
    private spinning: SpinResult | null = null;
    private shownTokens = -1;
    private jackpotBanner: GameObjects.Text | null = null;
    private comfortWheel!: GameObjects.Container;
    private comfortSlices!: GameObjects.Graphics;
    private comfortLabel!: GameObjects.Text;
    private comfortTurning = false;

    constructor ()
    {
        super('Roulette');
        this.keysFromControls = true;
    }

    create (): void
    {
        this.spinning = null;
        this.tokens = [];
        this.history = [];
        this.shownTokens = -1;
        this.jackpotBanner = null;
        this.setupScene();
        this.rotorAngle = Math.random() * 360;
        this.restingNumber = casino.get().history[0] ?? 0;

        this.add.image(0, 0, 'casino-bg').setOrigin(0);
        this.add.text(320, 6, 'SALON DES PROBABILITÉS', { fontFamily: FONT, fontSize: '8px', color: '#121016' }).setOrigin(0.5, 0).setDepth(5);
        for (const x of [120, 520])
        {
            const g = this.add.image(x, 74, 'glow').setTint(0xffd38a).setAlpha(0.5).setBlendMode(BlendModes.ADD);
            this.time.addEvent({ delay: 140, loop: true, callback: () => g.setAlpha(this.reduced ? 0.5 : 0.42 + Math.random() * 0.15) });
        }

        // The wheel: fixed bowl, turning rotor, the ball and its shadow, and a glow for the winning pocket.
        this.add.image(C.x, C.y, 'wheel-bowl').setDepth(10);
        this.rotor = this.add.image(C.x, C.y, 'wheel-rotor').setDepth(11).setAngle(this.rotorAngle);
        this.glow = this.add.image(C.x, C.y, 'glow').setScale(0.35).setTint(0xffd38a).setAlpha(0).setBlendMode(BlendModes.ADD).setDepth(12);
        this.ballShadow = this.add.ellipse(C.x, C.y, 5, 3, 0x000000, 0.4).setDepth(12.5);
        this.ball = this.add.image(C.x, C.y, 'ball').setDepth(13);
        this.placeBallInPocket();

        // Croupier announcement banner: « Faites vos jeux », « Rien ne va plus », the result.
        this.banner = this.add.text(C.x, 30, '', {
            fontFamily: FONT, fontSize: '8px', color: '#ffd38a', backgroundColor: '#121016', padding: { x: 6, y: 4 }
        }).setOrigin(0.5).setDepth(40);
        this.say('FAITES VOS JEUX');

        // History board, as above real tables: reds on the right, blacks on the left, the zero centred.
        this.add.rectangle(598, 176, 60, 236, 0x121016, 0.92).setStrokeStyle(1, 0xa87850).setDepth(20);
        this.add.text(598, 68, 'DERNIERS', { fontFamily: FONT, fontSize: '8px', color: '#ffd38a' }).setOrigin(0.5).setDepth(21);
        this.renderHistory(casino.get().history);

        // Token stack: the tokens still in hand (chips laid on the HTML layout are set aside).
        this.add.text(60, 210, 'JETONS', { fontFamily: FONT, fontSize: '8px', color: '#ffd38a' }).setOrigin(0.5);
        this.tokenText = this.add.text(60, 272, '', { fontFamily: FONT, fontSize: '8px', color: '#fff1d5' }).setOrigin(0.5);

        this.card = this.add.container(470, 140).setVisible(false).setDepth(30);
        this.bluffCard = this.add.container(470, 300).setVisible(false).setDepth(25);

        this.croupier = this.add.sprite(392, 292, 'croupier', '0').setOrigin(0.5, 1).setScale(1.5).setDepth(15);
        this.croupier.play('croupier-idle');
        const cGlow = this.add.image(392, 262, 'glow').setScale(0.9, 1.4).setTint(0xffd38a).setAlpha(0.25).setBlendMode(BlendModes.ADD).setDepth(14);
        this.addAmbient({ targets: this.croupier, y: 288, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.addAmbient({ targets: cGlow, alpha: 0.4, duration: 1100, yoyo: true, repeat: -1 });
        this.add.text(392, 304, 'LE CROUPIER', { fontFamily: FONT, fontSize: '8px', color: '#ffd38a', backgroundColor: '#121016', padding: { x: 3, y: 2 } }).setOrigin(0.5, 0).setDepth(16);
        this.add.text(470, 214, 'ESPACE : LANCER\nN : DONNE · V / B', {
            fontFamily: FONT, fontSize: '8px', color: '#d9c7a6', backgroundColor: '#121016', padding: { x: 4, y: 4 }, lineSpacing: 4
        }).setOrigin(0.5, 0).setDepth(16);

        // MUSEA hologram cameo on the upper-right rail, greeting visitors on every entry.
        const mGlow = this.add.image(520, 120, 'glow').setScale(0.75, 1.2).setTint(0x78f2eb).setAlpha(0.28).setBlendMode(BlendModes.ADD).setDepth(44);
        this.addAmbient({ targets: mGlow, alpha: 0.45, duration: 1100, yoyo: true, repeat: -1 });
        this.miniMusea = this.add.sprite(520, 138, 'musea', '0').setOrigin(0.5, 1).setScale(1.05).setAlpha(0.92).setDepth(45);
        this.miniMusea.play(this.reduced ? 'musea-idle' : 'musea-wave');
        this.addAmbient({ targets: this.miniMusea, y: 134, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.miniMusea.setInteractive({ useHandCursor: true }).on('pointerdown', (pointer: { event?: { target?: unknown } }, _lx: number, _ly: number, event: { stopPropagation?: () => void }) => {
            if (pointer?.event?.target && pointer.event.target !== this.game.canvas) return;
            event?.stopPropagation?.();
            this.speechBubble.hide(true);
            EventBus.emit('game:interact', 'reception');
        });
        this.speechBubble = new SpeechBubble(this, { anchorX: 520, anchorY: 88, maxWidth: 204, align: 'left', depth: 9600 });
        this.introduce();

        // Roue du Confort: a small wheel of accessibility profiles, each slice as wide as its chance.
        this.comfortTurning = false;
        this.comfortSlices = this.add.graphics();
        this.comfortWheel = this.add.container(COMFORT.x, COMFORT.y, [this.comfortSlices]).setDepth(18).setAngle(comfort.get().wheel.rotation);
        this.add.circle(COMFORT.x, COMFORT.y, 6, 0xa87850).setStrokeStyle(1, 0x121016).setDepth(19);
        this.add.triangle(COMFORT.x, COMFORT.y - COMFORT.r - 3, -5, -6, 5, -6, 0, 5, 0xffd38a).setStrokeStyle(1, 0x121016).setDepth(19);
        this.add.text(COMFORT.x, COMFORT.y - COMFORT.r - 18, 'CONFORT · A', { fontFamily: FONT, fontSize: '8px', color: '#9ff0b8', backgroundColor: '#121016', padding: { x: 2, y: 2 } }).setOrigin(0.5).setDepth(19);
        this.comfortLabel = this.add.text(COMFORT.x, COMFORT.y + COMFORT.r + 10, '', { fontFamily: FONT, fontSize: '8px', color: '#fff1d5', backgroundColor: '#121016', padding: { x: 2, y: 2 } }).setOrigin(0.5, 0).setDepth(19);
        this.drawComfort(comfort.get().wheel.frozen ?? comfortProbabilities());
        this.showComfortProfile();
        this.comfortSlices.setInteractive(new Geom.Circle(0, 0, COMFORT.r), Geom.Circle.Contains).on('pointerdown', () => void spinComfort());

        // Clicking the wheel launches the ball; any click gives the stage the keyboard (without scrolling).
        this.rotor.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.interact());
        this.input.on('pointerdown', () => this.game.canvas.parentElement?.focus({ preventScroll: true }));
        const offs = [
            casinoBus.on('spin', (result) => { this.speechBubble?.hide(true); this.spin(result); }),
            casinoBus.on('bluff-deal', () => this.dealBluff()),
            casinoBus.on('bluff-reveal', (r) => this.revealBluff(r)),
            casinoBus.on('feedback', (event: FeedbackEvent) => feedback(this, event)),
            casino.subscribe(() => this.setTokens(true)),
            casinoBus.on('comfort-spin', (spin) => this.spinComfortWheel(spin)),
            comfort.subscribe(() => {
                if (this.comfortTurning) return;
                const c = comfort.get();
                this.drawComfort(c.wheel.frozen ?? comfortProbabilities());
                this.showComfortProfile();
            })
        ];
        this.events.once('shutdown', () => {
            offs.forEach((off) => off());
            // Leaving mid-spin: the HTML table must not wait for an animation that will never end.
            if (this.spinning) casinoBus.emit('spin-done', this.spinning.operationId);
            if (this.comfortTurning) casinoBus.emit('comfort-done');
            this.spinning = null;
        });
        this.setTokens(false);
    }

    introduce (): void
    {
        this.speechBubble?.show(rouletteIntroText(store.get().balance));
    }

    protected interact (): void
    {
        if (!this.leaving) EventBus.emit('game:interact', 'spin');
    }

    protected handlesKey (key: string): boolean
    {
        return key in CASINO_KEYS;
    }

    protected onOtherKey (event: KeyboardEvent): void
    {
        CASINO_KEYS[event.key.toLowerCase()]?.();
    }

    protected onStore (s: State): void
    {
        super.onStore(s);
        this.setTokens(true);
        if (!s.settings.guideEnabled) this.speechBubble?.hide(true);
        const bubbleShown = this.speechBubble?.isVisible() ?? false;
        const effectiveMood = s.mascotMood !== 'idle' ? s.mascotMood : bubbleShown ? 'wave' : 'idle';
        this.miniMusea?.play(this.reduced ? 'musea-idle' : `musea-${effectiveMood}`, true);
    }

    /** Between spins the rotor keeps turning slowly, carrying the ball in its pocket. */
    update (_time: number, delta: number): void
    {
        if (this.spinning || !this.rotor) return;
        this.rotorAngle = (this.rotorAngle + (this.reduced ? 0 : (IDLE_SPEED * delta) / 1000)) % 360;
        this.rotor.setAngle(this.rotorAngle);
        this.placeBallInPocket();
    }

    private ballAt (worldAngle: number, radius: number): void
    {
        const a = (worldAngle * Math.PI) / 180;
        const x = C.x + Math.sin(a) * radius;
        const y = C.y - Math.cos(a) * radius;
        this.ball.setPosition(x, y);
        this.ballShadow.setPosition(x + 1, y + 1.5);
    }

    private placeBallInPocket (): void
    {
        this.ballAt(this.rotorAngle + pocketAngle(this.restingNumber), POCKET_R);
        this.glow.setPosition(this.ball.x, this.ball.y);
    }

    private say (text: string): void
    {
        this.banner.setText(text);
        if (!this.reduced) pop(this, this.banner);
    }

    private renderHistory (numbers: readonly number[]): void
    {
        this.history.forEach((t) => t.destroy());
        this.history = numbers.slice(0, 10).map((n, i) => {
            const col = colourOf(n);
            const x = col === 'rouge' ? 614 : col === 'noir' ? 582 : 598;
            return this.add.text(x, 86 + i * 20, String(n), {
                fontFamily: FONT, fontSize: '8px', color: COLOUR_HEX[col], backgroundColor: i === 0 ? '#3a2a1a' : undefined, padding: { x: 2, y: 2 }
            }).setOrigin(0.5).setDepth(21);
        });
    }

    /** Token stack HUD: one chip per token in hand; new chips drop in and land exactly on their slot. */
    private setTokens (animate: boolean): void
    {
        const inHand = available();
        if (inHand === this.shownTokens || !this.tokenText) return;
        this.shownTokens = inHand;
        const n = Math.min(inHand, 14);
        while (this.tokens.length > n) { const chip = this.tokens.pop()!; this.tweens.killTweensOf(chip); chip.destroy(); }
        while (this.tokens.length < n)
        {
            const i = this.tokens.length;
            const restY = 256 - i * 3;
            const chip = this.add.image(60, restY, 'casino-token').setDepth(i);
            if (animate && !this.reduced)
            {
                chip.y = restY - 20;
                this.tweens.add({ targets: chip, y: restY, duration: 260, ease: 'Bounce.easeOut', onComplete: () => { chip.y = restY; } });
            }
            this.tokens.push(chip);
        }
        this.tokenText.setText(`× ${inHand}`);
    }

    /**
     * Animate a spin whose number the visit API has already drawn. Ball and rotor positions are
     * computed backwards from the landing so the ball always settles in the right pocket.
     */
    spin (result: SpinResult): void
    {
        if (this.spinning) return;
        this.spinning = result;
        this.card.setVisible(false);
        this.jackpotBanner?.destroy();
        this.jackpotBanner = null;
        this.tweens.killTweensOf(this.glow);
        this.glow.setAlpha(0);
        this.croupier.play('croupier-deal');
        this.say('LA BILLE EST LANCÉE');

        const T = this.reduced ? 700 : 7200;
        const land = 0.8;                   // fraction of T when the ball settles in its pocket
        const r0 = this.rotorAngle;
        const rotorTravel = this.reduced ? 30 : 260; // rotor pushed by the croupier, then easing back to idle
        const rotorAt = (u: number): number => r0 + rotorTravel * (1 - (1 - u) ** 3) + IDLE_SPEED * (T / 1000) * u * 0.4;
        const target = pocketAngle(result.number);
        const b0 = r0 + pocketAngle(this.restingNumber);
        // Counter-clockwise ball: choose the travel so it lands exactly on the pocket at u = land.
        const landing = rotorAt(land) + target;
        const turns = this.reduced ? 1 : 8;
        const travel = 360 * turns + ((((b0 - landing) % 360) + 360) % 360);
        const ballEase = (x: number): number => 1 - (1 - x) ** 2.4;
        let lastPocket = -1;
        let calledRien = false;
        const state = { u: 0 };

        this.tweens.add({
            targets: state, u: 1, duration: T, ease: 'Linear',
            onUpdate: () => {
                const u = state.u;
                this.rotorAngle = rotorAt(u) % 360;
                this.rotor.setAngle(this.rotorAngle);
                if (!calledRien && u > 0.38) { calledRien = true; this.say('RIEN NE VA PLUS'); }
                if (u >= land)
                {
                    this.ballAt(rotorAt(u) + target, POCKET_R);
                    return;
                }
                const k = u / land;
                const angle = b0 - travel * ballEase(k);
                // Radius: runs on the track, spirals in, kicks off a deflector, then rattles into the pockets.
                let r = TRACK_R;
                if (k > 0.62 && k <= 0.72) r = TRACK_R - (TRACK_R - DEFLECT_R) * ((k - 0.62) / 0.1);
                else if (k > 0.72)
                {
                    const q = (k - 0.72) / 0.28;
                    const bounce = Math.abs(Math.sin(q * Math.PI * 4)) * 7 * (1 - q) ** 1.5;
                    r = DEFLECT_R - (DEFLECT_R - POCKET_R) * Math.min(1, q * 1.4) + bounce + (q < 0.08 ? 4 * (1 - q / 0.08) : 0);
                }
                this.ballAt(angle, r);
                // Rattle over the frets once the ball is down among the pockets.
                if (r < POCKET_R + 14)
                {
                    const rel = ((((angle - this.rotorAngle) % 360) + 360) % 360);
                    const idx = Math.round(rel / POCKET_DEG) % WHEEL_ORDER.length;
                    if (idx !== lastPocket) { lastPocket = idx; feedback(this, 'tick'); }
                }
            },
            onComplete: () => {
                this.restingNumber = result.number;
                this.rotorAngle = rotorAt(1) % 360;
                this.placeBallInPocket();
                this.resolve(result);
            }
        });
        if (!this.reduced) this.time.delayedCall(T * land, () => feedback(this, 'ball_landed'));
    }

    /** Announce, rake the losing chips, pay the winners, then reveal the memory of the number. */
    private resolve (result: SpinResult): void
    {
        this.say(announcement(result.number).toUpperCase());
        this.renderHistory([result.number, ...casino.get().history]);
        this.glow.setAlpha(0.9);
        if (!this.reduced) this.tweens.add({ targets: this.glow, alpha: 0.35, duration: 900, yoyo: true, repeat: 2 });
        const won = result.settlement.returned;
        const lost = result.settlement.outcomes.filter((o) => o.outcome === 'perdu').length;
        if (lost > 0) this.moveChips(Math.min(6, lost), { x: 300, y: 300 }, { x: 392, y: 270 });
        if (won > 0)
        {
            this.moveChips(Math.min(8, Math.ceil(won / 3)), { x: 392, y: 270 }, { x: 60, y: 250 });
            feedback(this, 'payout', { x: 60, y: 230, number: `+${won} JETON${won > 1 ? 'S' : ''}`, tint: [0xffd38a, 0xfff1d5] });
        }
        this.time.delayedCall(this.reduced ? 0 : 700, () => this.reveal(result));
    }

    private moveChips (count: number, from: { x: number; y: number }, to: { x: number; y: number }): void
    {
        if (this.reduced) return;
        for (let i = 0; i < count; i++)
        {
            const chip = this.add.image(from.x + (Math.random() - 0.5) * 30, from.y + (Math.random() - 0.5) * 10, 'casino-token').setDepth(35);
            this.tweens.add({
                targets: chip, x: to.x + (Math.random() - 0.5) * 6, y: to.y - i * 2, duration: 420, delay: i * 50, ease: 'Cubic.easeInOut',
                onComplete: () => chip.destroy()
            });
        }
    }

    private finish (result: SpinResult): void
    {
        if (this.spinning?.operationId !== result.operationId) return;
        this.spinning = null;
        casinoBus.emit('spin-done', result.operationId);
    }

    private reveal (result: SpinResult): void
    {
        const exhibit = catalogue.byId.get(result.exhibitId);
        if (!exhibit) { this.finish(result); return; }
        this.tweens.killTweensOf(this.card);
        this.card.removeAll(true);
        const back = this.add.image(0, 0, 'casino-card-back').setScale(2);
        this.card.add(back).setVisible(true).setScale(this.reduced ? 1 : 0.2).setAlpha(1).setPosition(470, 140);
        const face = (): void => {
            this.card.removeAll(true);
            const color = RARITY_COLOR[result.rarity];
            const g = this.add.graphics();
            g.fillStyle(color).fillRect(-44, -60, 88, 120);
            g.fillStyle(0x121016).fillRect(-41, -57, 82, 114);
            g.lineStyle(1, color).strokeRect(-37, -53, 74, 72);
            const art = this.add.image(0, -17, `art-${exhibit.art}`).setScale(2.5);
            const num = this.add.text(-34, -50, String(result.number), { fontFamily: FONT, fontSize: '8px', color: COLOUR_HEX[colourOf(result.number)], backgroundColor: '#121016', padding: { x: 1, y: 1 } });
            const year = this.add.text(0, 30, String(exhibit.year), { fontFamily: FONT, fontSize: '8px', color: '#fff1d5' }).setOrigin(0.5);
            const rar = this.add.text(0, 46, RARITY_LABEL[result.rarity], { fontFamily: FONT, fontSize: '8px', color: `#${color.toString(16)}` }).setOrigin(0.5);
            this.card.add([g, art, num, year, rar]);
            this.finish(result);
            feedback(this, result.rarity === 'legendaire' ? 'card_legendary' : 'card_revealed', {
                x: 470, y: 140, tint: [color, 0xffd38a, 0xb48cff], number: result.rarity === 'legendaire' ? 'LÉGENDAIRE !' : undefined,
                reducedLabel: RARITY_LABEL[result.rarity]
            });
            if (result.jackpot) this.jackpot(result.jackpot);
            this.time.delayedCall(this.reduced ? 0 : 1600, () => { if (!this.spinning) this.say('FAITES VOS JEUX'); });
        };
        if (this.reduced) { face(); return; }
        this.tweens.add({
            targets: this.card, scaleX: 1, scaleY: 1, duration: 280, ease: 'Back.easeOut',
            onComplete: () => this.tweens.add({
                targets: this.card, scaleX: 0, duration: 140, ease: 'Sine.easeIn',
                onComplete: () => {
                    face();
                    this.tweens.add({ targets: this.card, scaleX: 1, duration: 160, ease: 'Sine.easeOut', onComplete: () => this.card.setScale(1) });
                    this.tweens.add({ targets: this.card, y: 134, duration: 80, yoyo: true, ease: 'Sine.easeOut', onComplete: () => { this.card.y = 140; } });
                }
            })
        });
    }

    /** Completing a wing's set of cards: the strongest response, through the large feedback tier. */
    private jackpot (wingId: string): void
    {
        const wing = WINGS.find((w) => w.id === wingId);
        this.jackpotBanner?.destroy();
        const banner = this.add.text(C.x, 172, `BRELAN ${wing ? `${wing.from}–${wing.to}` : ''} !\nJACKPOT +1 JETON`, {
            fontFamily: FONT, fontSize: '16px', color: '#ffd38a', align: 'center', backgroundColor: '#121016', padding: { x: 8, y: 8 }
        }).setOrigin(0.5).setDepth(45);
        this.jackpotBanner = banner;
        feedback(this, 'jackpot', { x: C.x, y: 172, tint: [0xffd38a, 0xfff1d5], number: '+1 JETON' });
        if (this.reduced) return;
        const rain = this.add.particles(0, -10, 'casino-token', {
            x: { min: 0, max: 640 }, speedY: { min: 90, max: 180 }, speedX: { min: -20, max: 20 }, gravityY: 160,
            rotate: { min: -40, max: 40 }, lifespan: 2600, scale: { min: 0.8, max: 1.2 }, emitting: false
        }).setDepth(20000);
        rain.explode(40);
        this.time.delayedCall(3000, () => rain.destroy());
        pop(this, banner);
        this.time.delayedCall(2600, () => { if (this.jackpotBanner === banner) { banner.destroy(); this.jackpotBanner = null; } });
    }

    /** Slices of the Roue du Confort, clockwise from the pointer at the top. */
    private drawComfort (p: Record<PresetId, number>): void
    {
        const g = this.comfortSlices.clear();
        for (const slice of slices(p))
        {
            const a0 = ((slice.start - 90) * Math.PI) / 180;
            const a1 = ((slice.end - 90) * Math.PI) / 180;
            g.fillStyle(Number.parseInt(PRESETS[slice.id].colour.slice(1), 16)).slice(0, 0, COMFORT.r, a0, a1, false).fillPath();
            g.lineStyle(1, 0x121016).slice(0, 0, COMFORT.r, a0, a1, false).strokePath();
        }
        g.lineStyle(2, 0x3b2218).strokeCircle(0, 0, COMFORT.r + 1);
    }

    private showComfortProfile (): void
    {
        const active = comfort.get().active;
        this.comfortLabel.setText(active ? PRESETS[active].short : 'NORMAL');
    }

    /** Turn the comfort wheel to the rotation the spin chose, then tell the HTML table. */
    private spinComfortWheel (spin: { rotation: number; probabilities: Record<PresetId, number>; landed: PresetId; duration: number }): void
    {
        this.comfortTurning = true;
        this.drawComfort(spin.probabilities);
        this.tweens.killTweensOf(this.comfortWheel);
        this.comfortLabel.setText('…');
        const done = (): void => {
            this.comfortWheel.setAngle(spin.rotation);
            this.comfortTurning = false;
            this.comfortLabel.setText(PRESETS[spin.landed].short);
            if (!this.reduced) pop(this, this.comfortLabel);
            this.croupier.play('croupier-deal');
            casinoBus.emit('comfort-done');
        };
        if (this.reduced || spin.duration === 0) { done(); return; }
        // Same four turns as the HTML wheel, from where the scene's wheel stands now.
        const start = spin.rotation - (((spin.rotation - this.comfortWheel.angle) % 360 + 360) % 360) - 4 * 360;
        const state = { u: 0 };
        // Phaser wraps `angle`; tween a plain number and apply it so the wheel makes its full turns.
        this.tweens.add({
            targets: state, u: 1, duration: spin.duration, ease: 'Cubic.easeOut',
            onUpdate: () => this.comfortWheel.setAngle(start + (spin.rotation - start) * state.u),
            onComplete: done
        });
    }

    /** Vrai ou Bluff: the Croupier deals a face-down card on the table. Ends exactly at its rest pose. */
    private dealBluff (): void
    {
        const rest = { x: 470, y: 300 };
        this.tweens.killTweensOf(this.bluffCard);
        this.bluffCard.removeAll(true).setVisible(true).setPosition(rest.x, rest.y).setAngle(0).setScale(1);
        this.bluffCard.add(this.add.image(0, 0, 'casino-card-back').setScale(1.2));
        this.croupier.play('croupier-shuffle');
        feedback(this, 'card_dealt');
        if (this.reduced) return;
        this.bluffCard.setPosition(392, 270).setAngle(-30).setScale(0.6);
        this.tweens.add({
            targets: this.bluffCard, x: rest.x, y: rest.y, angle: 0, scale: 1, duration: 420, ease: 'Cubic.easeOut',
            onComplete: () => this.bluffCard.setPosition(rest.x, rest.y).setAngle(0).setScale(1)
        });
    }

    /** Flip the bluff card: VRAI or BLUFF, with GAGNÉ/PERDU and the stake result in text, not colour alone. */
    private revealBluff (r: { truth: boolean; correct: boolean; staked: boolean }): void
    {
        this.tweens.killTweensOf(this.bluffCard);
        this.bluffCard.setVisible(true).setPosition(470, 300).setAngle(0).setScale(1);
        const face = (): void => {
            this.bluffCard.removeAll(true);
            const ring = r.correct ? 0x9ff0b8 : 0xffaa9f;
            const g = this.add.graphics();
            g.fillStyle(ring).fillRect(-27, -36, 54, 72);
            g.fillStyle(0x121016).fillRect(-24, -33, 48, 66);
            const label = this.add.text(0, -12, r.truth ? 'VRAI' : 'BLUFF', { fontFamily: FONT, fontSize: '8px', color: r.truth ? '#9ff0b8' : '#ffaa9f' }).setOrigin(0.5);
            const mark = this.add.text(0, 4, r.correct ? 'GAGNÉ' : 'PERDU', { fontFamily: FONT, fontSize: '8px', color: '#fff1d5' }).setOrigin(0.5);
            const stake = this.add.text(0, 20, r.staked ? (r.correct ? '+1' : '-1') : '—', { fontFamily: FONT, fontSize: '8px', color: '#ffd38a' }).setOrigin(0.5);
            this.bluffCard.add([g, label, mark, stake]);
            this.croupier.play('croupier-deal');
            feedback(this, r.correct ? 'bluff_won' : 'bluff_lost', {
                x: 470, y: 290, tint: r.correct ? [0x9ff0b8, 0xffd38a] : [0xffaa9f], number: r.staked ? (r.correct ? '+1 JETON' : '-1 JETON') : undefined,
                reducedLabel: r.correct ? 'GAGNÉ' : 'PERDU'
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
}
