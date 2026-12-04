import { BlendModes, type GameObjects } from 'phaser';
import { WINGS } from '@musea/shared';
import type { MascotMood } from '@musea/shared/receptionist';
import { ExploreScene } from './ExploreScene';
import { Player } from '../objects/Player';
import { SpeechBubble, lobbyIntroText } from '../objects/SpeechBubble';
import { LOBBY_DOOR_X, LOBBY_FLOOR_Y } from '../art/backgrounds';
import { lobbyPlaces } from '../../places';
import { store, type State } from '../../state/store';

interface Box { x: number; y: number; w: number; h: number }

const BOUNDS = { x0: 10, x1: 630, y0: LOBBY_FLOOR_Y + 8, y1: 352 };
const COLLIDERS: Box[] = [
    { x: 280, y: 202, w: 80, h: 22 }, // MUSEA's projector basin
    { x: 18, y: 252, w: 96, h: 40 },  // Litha counter
    { x: 180, y: 268, w: 32, h: 32 }, // tour kiosk
    { x: 428, y: 262, w: 40, h: 38 }, // collections cabinet
    { x: 540, y: 236, w: 72, h: 62 }, // roulette alcove
    { x: 98, y: 318, w: 50, h: 14 },  // benches
    { x: 492, y: 318, w: 50, h: 14 },
    { x: 252, y: 278, w: 10, h: 12 }, // lamp posts
    { x: 378, y: 278, w: 10, h: 12 }
];

/** Front-facing lobby: four decade doors, MUSEA on her projector, the coffee counter and the casino alcove. */
export class Lobby extends ExploreScene
{
    private musea!: GameObjects.Sprite;
    private moodBadge!: GameObjects.Text;
    private speechBubble!: SpeechBubble;
    private lastMood: MascotMood = 'idle';

    constructor ()
    {
        super('Lobby');
    }

    create (data: { from?: string }): void
    {
        this.add.image(0, 0, 'lobby-bg').setOrigin(0).setDepth(-1000);
        this.setupExplore();

        // Title banner and door signs: real text, decorative here (the HTML header carries it too).
        this.add.text(320, 84, 'MUSEA 2046', { fontFamily: '"Press Start 2P"', fontSize: '13px', color: '#ffd38a' }).setOrigin(0.5).setDepth(-900);
        this.add.text(320, 101, '2006 — 2046', { fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#fff1d5' }).setOrigin(0.5).setDepth(-900);

        const places = lobbyPlaces();
        WINGS.forEach((wing, i) => {
            const x = LOBBY_DOOR_X[i];
            this.add.text(x, 53, `${wing.from}–${wing.to}`, { fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#ffd38a' }).setOrigin(0.5).setDepth(-900);
            this.add.image(x, 28, `emblem-${wing.id}`).setDepth(-900);
            const glow = this.add.image(x, 160, 'glow').setScale(1.6, 2.2).setTint(wing.accent).setAlpha(0.18).setBlendMode(BlendModes.ADD).setDepth(-800);
            this.addAmbient({ targets: glow, alpha: 0.3, duration: 1600 + i * 230, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            this.addEmitter(this.add.particles(x, 150, 'dust', {
                x: { min: -26, max: 26 }, y: { min: -10, max: 50 }, lifespan: 2200, speedY: { min: -8, max: -3 },
                alpha: { start: 0.8, end: 0 }, scale: { min: 0.5, max: 1 }, tint: wing.accent, frequency: 380, blendMode: BlendModes.ADD
            }).setDepth(-700));
            const place = places.find((p) => p.id === `door-${wing.id}`);
            if (!place) return;
            this.addSpot({
                place, promptX: x, promptY: LOBBY_FLOOR_Y - 18, reach: 30,
                distance: () => Math.hypot(this.player.x - x, (this.player.y - LOBBY_FLOOR_Y - 12) * 1.4),
                hit: { x: x - 36, y: 70, w: 72, h: LOBBY_FLOOR_Y - 70 }
            });
        });

        const sign = { fontFamily: '"Press Start 2P"', fontSize: '7px', color: '#fff1d5', backgroundColor: '#211613', padding: { x: 4, y: 3 } };
        for (const { label, x, y } of [
            { label: 'CAFÉ', x: 66, y: 214 },
            { label: 'VISITE', x: 196, y: 247 },
            { label: 'CARTES', x: 448, y: 247 },
            { label: 'ROULETTE', x: 576, y: 220 }
        ]) this.add.text(x, y, label, sign).setOrigin(0.5).setDepth(-899);

        // MUSEA, floating above her projector.
        const beam = this.add.image(320, 196, 'glow').setScale(1.4, 2.6).setTint(0x78f2eb).setAlpha(0.25).setBlendMode(BlendModes.ADD).setDepth(205);
        this.addAmbient({ targets: beam, alpha: 0.4, scaleX: 1.55, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.musea = this.add.sprite(320, 196, 'musea', '0').setOrigin(0.5, 1).setScale(2).setAlpha(0.92).setDepth(210);
        this.musea.play('musea-idle');
        this.addAmbient({ targets: this.musea, y: 190, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.flicker(this.musea, 0.92);
        this.moodBadge = this.add.text(320, 102, '', {
            fontFamily: '"Press Start 2P"', fontSize: '8px', color: '#78f2eb', backgroundColor: '#121016', padding: { x: 4, y: 3 }
        }).setOrigin(0.5).setDepth(215).setVisible(false);
        this.speechBubble = new SpeechBubble(this, { anchorX: 320, anchorY: 102, maxWidth: 204, align: 'center', depth: 9600 });
        this.lastMood = 'idle';
        this.addEmitter(this.add.particles(320, 210, 'sparkle', {
            x: { min: -24, max: 24 }, lifespan: 1500, speedY: { min: -30, max: -12 }, scale: { start: 0.6, end: 0 },
            alpha: { start: 0.8, end: 0 }, tint: 0x78f2eb, frequency: 220, blendMode: BlendModes.ADD
        }).setDepth(211));

        // Lamps along the runner and over the doors.
        for (const x of [257, 383])
        {
            this.add.image(x, 290, 'lamppost').setOrigin(0.5, 1).setDepth(290);
            const g = this.add.image(x, 250, 'glow').setScale(0.9).setTint(0xffd38a).setAlpha(0.55).setBlendMode(BlendModes.ADD).setDepth(2000);
            this.flicker(g, 0.55);
        }
        for (const x of [26, 142, 258, 390, 502, 614])
        {
            this.add.image(x, 120, 'sconce').setDepth(-850);
            const g = this.add.image(x, 116, 'glow').setScale(0.6).setTint(0xffd38a).setAlpha(0.6).setBlendMode(BlendModes.ADD).setDepth(-840);
            this.flicker(g, 0.6);
        }

        // Furniture.
        this.add.image(123, 332, 'bench').setOrigin(0.5, 1).setDepth(332);
        this.add.image(517, 332, 'bench').setOrigin(0.5, 1).setDepth(332);
        for (const [x, y] of [[236, 226], [404, 226], [12, 352], [628, 352], [150, 206], [490, 206]]) this.add.image(x, y, 'plant').setOrigin(0.5, 1).setDepth(y);

        // Coffee steam and the slowly turning wheel in the casino alcove.
        this.addEmitter(this.add.particles(61, 250, 'steam', {
            x: { min: -3, max: 3 }, lifespan: 1600, speedY: { min: -18, max: -10 }, speedX: { min: -3, max: 3 },
            scale: { start: 0.7, end: 1.6 }, alpha: { start: 0.55, end: 0 }, frequency: 260
        }).setDepth(300));
        const miniWheel = this.add.image(576, 266, 'wheel').setScale(0.2).setDepth(299);
        this.addAmbient({ targets: miniWheel, angle: 360, duration: 9000, repeat: -1 });
        const casinoGlow = this.add.image(576, 262, 'glow').setTint(0xb48cff).setAlpha(0.35).setBlendMode(BlendModes.ADD).setDepth(298);
        this.addAmbient({ targets: casinoGlow, alpha: 0.55, duration: 700, yoyo: true, repeat: -1 });

        const spots: Array<[string, number, number, number, { x: number; y: number; w: number; h: number }]> = [
            ['musea', 320, 230, 34, { x: 296, y: 120, w: 48, h: 90 }],
            ['tour', 196, 308, 24, { x: 178, y: 254, w: 36, h: 48 }],
            ['coffee', 66, 300, 30, { x: 18, y: 220, w: 96, h: 72 }],
            ['collections', 448, 306, 24, { x: 428, y: 254, w: 40, h: 48 }],
            ['roulette', 576, 304, 32, { x: 540, y: 226, w: 72, h: 74 }]
        ];
        for (const [id, x, y, reach, hit] of spots)
        {
            const place = places.find((p) => p.id === id);
            if (!place) continue;
            this.addSpot({ place, promptX: x, promptY: y - 34, reach, distance: () => Math.hypot(this.player.x - x, this.player.y - y), hit });
        }

        // Arrive in front of the door we came from, or at the foot of the runner.
        const fromIndex = WINGS.findIndex((w) => `/ailes/${w.id}` === data?.from);
        const start = fromIndex >= 0 ? { x: LOBBY_DOOR_X[fromIndex], y: LOBBY_FLOOR_Y + 22 } : data?.from === '/roulette' ? { x: 576, y: 318 } : { x: 320, y: 336 };
        this.player = new Player(this, start.x, start.y, 2);
        this.player.setPosition(start.x, start.y);
        this.player.face(0, fromIndex >= 0 ? 1 : -1);
        this.player.face(0, 0);

        this.introduce(data?.from);
        this.onStore(store.get());
    }

    introduce (from?: string): void
    {
        this.speechBubble?.show(lobbyIntroText(from, store.get().restored.length));
    }

    protected onDigit (n: number): void
    {
        if (n >= 1 && n <= 4) this.interact(`door-${WINGS[n - 1].id}`);
    }

    protected onStore (s: State | null): void
    {
        if (!s) return;
        super.onStore(s);
        if (!s.settings.guideEnabled) this.speechBubble?.hide(true);
        const bubbleShown = this.speechBubble?.isVisible() ?? false;
        const effectiveMood: MascotMood = s.mascotMood !== 'idle'
            ? s.mascotMood
            : s.nearPlace === 'musea' ? 'wave'
            : bubbleShown || s.guide.message !== null ? 'talk'
            : 'idle';
        const animKey = this.reduced ? 'musea-idle' : `musea-${effectiveMood}`;
        this.musea?.play(animKey, true);

        const badgeGlyph: Record<MascotMood, string> = {
            idle: '',
            wave: '!',
            talk: '',
            think: '…',
            curious: '?',
            celebrate: '✦'
        };
        const glyph = badgeGlyph[effectiveMood];
        if (this.moodBadge)
        {
            this.moodBadge.setText(glyph);
            this.moodBadge.setColor(effectiveMood === 'celebrate' ? '#ffd38a' : '#78f2eb');
            this.moodBadge.setVisible(!bubbleShown && glyph.length > 0);
        }
        if (effectiveMood === 'celebrate' && this.lastMood !== 'celebrate' && !this.reduced)
        {
            const burst = this.add.particles(320, 154, 'sparkle', {
                speed: { min: 18, max: 62 }, lifespan: 750, scale: { start: 0.9, end: 0 },
                tint: [0xffd38a, 0x78f2eb, 0xffffff], blendMode: BlendModes.ADD, emitting: false
            }).setDepth(216);
            burst.explode(18);
            this.time.delayedCall(900, () => burst.destroy());
        }
        this.lastMood = effectiveMood;
    }

    protected playerScreen (): { x: number; y: number }
    {
        return { x: this.player.x, y: this.player.y };
    }

    protected moveBy (sx: number, sy: number, dist: number): number
    {
        const p = this.playerScreen();
        let nx = p.x + sx * dist;
        let ny = p.y + sy * dist;
        // Walking up into a doorway enters the wing.
        if (ny < BOUNDS.y0 && sy < 0)
        {
            const door = LOBBY_DOOR_X.findIndex((x) => Math.abs(p.x - x) < 22);
            if (door >= 0) { this.interact(`door-${WINGS[door].id}`); return 0; }
        }
        nx = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, nx));
        ny = Math.max(BOUNDS.y0, Math.min(BOUNDS.y1, ny));
        const blocked = (x: number, y: number): boolean => COLLIDERS.some((b) => x > b.x - 5 && x < b.x + b.w + 5 && y > b.y && y < b.y + b.h + 3);
        if (blocked(nx, ny))
        {
            if (!blocked(nx, p.y)) ny = p.y;
            else if (!blocked(p.x, ny)) nx = p.x;
            else return 0;
        }
        this.player.setPosition(nx, ny);
        return Math.hypot(nx - p.x, ny - p.y);
    }
}
