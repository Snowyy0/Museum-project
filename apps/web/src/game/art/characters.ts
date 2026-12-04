import type { Scene } from 'phaser';
import { makeTexture, addFrame, rect, dot, outline, rowAlpha, type Ctx } from './canvas';

// Original characters, drawn at 2× pixel density: the time-travelling visitor (five outfits),
// MUSEA the holographic guide, and Le Croupier. Coordinates are scene units; .5 is one device pixel.

export const PLAYER_W = 16;
export const PLAYER_H = 24;
export const PLAYER_DIRS = ['down', 'up', 'side'] as const;
export type PlayerDir = (typeof PLAYER_DIRS)[number];

const BASE = {
    hair: '#4a2a18', hairLight: '#7a4a2a', hairDark: '#2e190e', skin: '#f2c29b', skinShade: '#d39a72', skinLight: '#ffdcbc',
    eye: '#1b1b2a', eyeWhite: '#fff7ea', blush: '#e89a8a', mouth: '#9c4a3a',
    jacket: '#a8442c', jacketShade: '#7a2f1e', jacketLight: '#c9603f', zip: '#e0c08a', shirt: '#eadbb8',
    pants: '#2f3b63', pantsShade: '#202a49', pantsLight: '#3f4e7e', shoe: '#2a1810', sole: '#d8c8b0',
    pack: '#7a5636', packShade: '#563b23', packLight: '#9a7048', buckle: '#ffd38a'
};

/** Casino-themed outfits: one per card suit, with the suit on the chest. */
export const AVATARS = ['voyageur', 'pique', 'coeur', 'carreau', 'trefle'] as const;
export type AvatarKey = (typeof AVATARS)[number];
const OUTFITS: Record<AvatarKey, { jacket: string; jacketShade: string; jacketLight: string; suit: string | null }> = {
    voyageur: { jacket: BASE.jacket, jacketShade: BASE.jacketShade, jacketLight: BASE.jacketLight, suit: null },
    pique: { jacket: '#2b2b3a', jacketShade: '#1a1a24', jacketLight: '#44445a', suit: 'spade' },
    coeur: { jacket: '#b3243a', jacketShade: '#7e1626', jacketLight: '#d2465a', suit: 'heart' },
    carreau: { jacket: '#d0641f', jacketShade: '#9a4512', jacketLight: '#ea8442', suit: 'diamond' },
    trefle: { jacket: '#1f7a46', jacketShade: '#145431', jacketLight: '#36985f', suit: 'club' }
};
// Suit glyphs in device pixels (5×5) for a crisper emblem.
const SUITS: Record<string, string[]> = {
    spade: ['..#..', '.###.', '#####', '..#..', '.###.'],
    heart: ['##.##', '#####', '#####', '.###.', '..#..'],
    diamond: ['..#..', '.###.', '#####', '.###.', '..#..'],
    club: ['.###.', '.###.', '#####', '..#..', '.###.']
};

let C = BASE;
let suit: string | null = null;

interface Pose { bob: number; liftL: number; liftR: number; armL: number; armR: number; stride: number; blink: boolean }

const IDLE_FRAMES = 8;
const WALK_FRAMES = 6;

function idlePose (i: number): Pose
{
    const breath = [0, 0, 0.5, 0.5, 0.5, 0, 0, 0][i];
    return { bob: breath, liftL: 0, liftR: 0, armL: breath, armR: breath, stride: 0, blink: i === 6 };
}

function walkPose (i: number): Pose
{
    const ph = (i / WALK_FRAMES) * Math.PI * 2;
    const s = Math.sin(ph);
    const half = (v: number): number => Math.round(v * 2) / 2;
    return {
        bob: Math.abs(Math.cos(ph)) > 0.85 ? -0.5 : 0,
        liftL: s > 0.3 ? half(1.5 * s) : 0,
        liftR: s < -0.3 ? half(-1.5 * s) : 0,
        armL: half(s), armR: half(-s), stride: half(2 * s), blink: false
    };
}

function legs (ctx: Ctx, ox: number, oy: number, p: Pose, side: boolean): void
{
    if (side)
    {
        const a = p.stride;
        rect(ctx, ox + 6 - a, oy + 16, 3, 6, C.pantsShade);
        rect(ctx, ox + 5.5 - a, oy + 22, 4, 1.5, C.shoe); rect(ctx, ox + 5.5 - a, oy + 23.5, 4, 0.5, C.sole);
        rect(ctx, ox + 7 + a, oy + 16, 3, 6, C.pants); rect(ctx, ox + 7 + a, oy + 16, 0.5, 6, C.pantsLight);
        rect(ctx, ox + 7 + a, oy + 22, 4.5, 1.5, C.shoe); rect(ctx, ox + 7 + a, oy + 23.5, 4.5, 0.5, C.sole);
        dot(ctx, ox + 10 + a, oy + 22, C.sole);
        return;
    }
    for (const [x, lift, col] of [[5, p.liftL, C.pants], [8, p.liftR, C.pantsShade]] as const)
    {
        rect(ctx, ox + x, oy + 16, 3, 6 - lift, col);
        rect(ctx, ox + x + 2.5, oy + 16, 0.5, 6 - lift, C.pantsShade);
        rect(ctx, ox + x - 0.5, oy + 22 - lift, 3.5, 1.5, C.shoe);
        rect(ctx, ox + x - 0.5, oy + 23.5 - lift, 3.5, 0.5, C.sole);
        dot(ctx, ox + x + 1, oy + 22 - lift, C.sole);
    }
}

function eyes (ctx: Ctx, ox: number, oy: number, xs: number[], blink: boolean): void
{
    for (const x of xs)
    {
        if (blink) { rect(ctx, ox + x, oy + 7, 1.5, 0.5, C.eye); continue; }
        rect(ctx, ox + x, oy + 6, 1.5, 2, C.eyeWhite);
        rect(ctx, ox + x + 0.5, oy + 6.5, 1, 1.5, C.eye);
        dot(ctx, ox + x + 0.5, oy + 6.5, '#ffffff');
    }
}

function drawPlayer (ctx: Ctx, ox: number, oy0: number, dir: PlayerDir, p: Pose): void
{
    legs(ctx, ox, oy0, p, dir === 'side');
    const oy = oy0 + p.bob;
    if (dir === 'down')
    {
        rect(ctx, ox + 2, oy + 10 + p.armL, 2, 5, C.jacket); rect(ctx, ox + 2, oy + 10 + p.armL, 0.5, 5, C.jacketLight);
        rect(ctx, ox + 2, oy + 15 + p.armL, 2, 1, C.skin); dot(ctx, ox + 3.5, oy + 15.5 + p.armL, C.skinShade);
        rect(ctx, ox + 12, oy + 10 + p.armR, 2, 5, C.jacketShade);
        rect(ctx, ox + 12, oy + 15 + p.armR, 2, 1, C.skinShade);
        rect(ctx, ox + 4, oy + 10, 8, 6, C.jacket);
        rect(ctx, ox + 4, oy + 10, 1, 6, C.jacketLight);
        rect(ctx, ox + 11, oy + 10, 1, 6, C.jacketShade);
        rect(ctx, ox + 6.5, oy + 10, 3, 2.5, C.shirt);
        rect(ctx, ox + 7.75, oy + 12.5, 0.5, 3.5, C.zip);
        rect(ctx, ox + 5, oy + 13.5, 1.5, 0.5, C.jacketShade); rect(ctx, ox + 9.5, oy + 13.5, 1.5, 0.5, C.jacketShade);
        rect(ctx, ox + 4, oy + 15.5, 8, 0.5, C.jacketShade);
        rect(ctx, ox + 5, oy + 10, 0.5, 5, C.packShade); rect(ctx, ox + 10.5, oy + 10, 0.5, 5, C.packShade);
        if (suit) SUITS[suit].forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') dot(ctx, ox + 6 + i / 2, oy + 12.5 + j / 2, '#fff1d5'); }));
        rect(ctx, ox + 7, oy + 9, 2, 1, C.skinShade);
        rect(ctx, ox + 4, oy + 4, 8, 5.5, C.skin);
        rect(ctx, ox + 4, oy + 8.5, 8, 1, C.skinShade);
        rect(ctx, ox + 3.5, oy + 6, 0.5, 1.5, C.skinShade); rect(ctx, ox + 12, oy + 6, 0.5, 1.5, C.skinShade);
        rect(ctx, ox + 4, oy + 1, 8, 3.5, C.hair);
        rect(ctx, ox + 3, oy + 2, 1, 5, C.hair); rect(ctx, ox + 12, oy + 2, 1, 5, C.hair);
        rect(ctx, ox + 4.5, oy + 4, 2.5, 1.5, C.hair); rect(ctx, ox + 9, oy + 4, 1.5, 1, C.hair);
        rect(ctx, ox + 5, oy + 0.5, 4, 0.5, C.hair); dot(ctx, ox + 9.5, oy + 0.5, C.hairDark);
        rect(ctx, ox + 5.5, oy + 1.5, 2, 0.5, C.hairLight); rect(ctx, ox + 8.5, oy + 2, 1.5, 0.5, C.hairLight);
        rect(ctx, ox + 4, oy + 3.5, 8, 0.5, C.hairDark);
        eyes(ctx, ox, oy, [5, 9.5], p.blink);
        dot(ctx, ox + 5, oy + 8, C.blush); dot(ctx, ox + 10.5, oy + 8, C.blush);
        rect(ctx, ox + 7.5, oy + 8.5, 1, 0.5, C.mouth);
    }
    else if (dir === 'up')
    {
        rect(ctx, ox + 2, oy + 10 + p.armR, 2, 5, C.jacketShade); rect(ctx, ox + 2, oy + 15 + p.armR, 2, 1, C.skinShade);
        rect(ctx, ox + 12, oy + 10 + p.armL, 2, 5, C.jacket); rect(ctx, ox + 12, oy + 15 + p.armL, 2, 1, C.skin);
        rect(ctx, ox + 4, oy + 10, 8, 6, C.jacket);
        rect(ctx, ox + 4.5, oy + 10.5, 7, 5.5, C.pack);
        rect(ctx, ox + 4.5, oy + 10.5, 7, 2, C.packShade);
        rect(ctx, ox + 4.5, oy + 12.5, 7, 0.5, C.packLight);
        rect(ctx, ox + 7.25, oy + 12, 1.5, 1.5, C.buckle); dot(ctx, ox + 7.75, oy + 12.5, C.packShade);
        for (let x = 5; x < 11; x += 1) dot(ctx, ox + x, oy + 15, C.packLight);
        rect(ctx, ox + 7, oy + 9, 2, 1, C.skinShade);
        rect(ctx, ox + 4, oy + 1, 8, 8.5, C.hair);
        rect(ctx, ox + 3, oy + 2, 1, 6, C.hair); rect(ctx, ox + 12, oy + 2, 1, 6, C.hair);
        rect(ctx, ox + 5, oy + 0.5, 6, 0.5, C.hair);
        rect(ctx, ox + 5.5, oy + 2, 3, 0.5, C.hairLight); rect(ctx, ox + 7, oy + 4, 2, 0.5, C.hairLight); rect(ctx, ox + 6, oy + 6, 1, 0.5, C.hairLight);
        rect(ctx, ox + 4, oy + 8.5, 8, 1, C.hairDark);
    }
    else
    {
        rect(ctx, ox + 3, oy + 10, 4, 6, C.pack); rect(ctx, ox + 3, oy + 10, 4, 1, C.packShade); rect(ctx, ox + 3, oy + 13, 4, 0.5, C.packLight);
        dot(ctx, ox + 4.5, oy + 12, C.buckle);
        rect(ctx, ox + 6, oy + 10, 5, 6, C.jacket); rect(ctx, ox + 10, oy + 10, 1, 6, C.jacketShade);
        rect(ctx, ox + 6, oy + 15.5, 5, 0.5, C.jacketShade);
        rect(ctx, ox + 9.5, oy + 10, 1.5, 2, C.shirt);
        rect(ctx, ox + 7 + p.stride / 2, oy + 11, 2, 5, C.jacketShade); rect(ctx, ox + 7 + p.stride / 2, oy + 11, 0.5, 5, C.jacketLight);
        rect(ctx, ox + 7 + p.stride / 2, oy + 16, 2, 1, C.skin);
        rect(ctx, ox + 8, oy + 9, 2, 1, C.skinShade);
        rect(ctx, ox + 7, oy + 4, 6, 5.5, C.skin); rect(ctx, ox + 7, oy + 8.5, 6, 1, C.skinShade);
        rect(ctx, ox + 13, oy + 6.5, 0.5, 1, C.skinShade);
        rect(ctx, ox + 5, oy + 1, 7, 3.5, C.hair); rect(ctx, ox + 4, oy + 2, 3, 7, C.hair);
        rect(ctx, ox + 7, oy + 4, 4, 1, C.hair); rect(ctx, ox + 6, oy + 0.5, 4, 0.5, C.hair);
        rect(ctx, ox + 6, oy + 1.5, 3, 0.5, C.hairLight); rect(ctx, ox + 4.5, oy + 4, 1, 0.5, C.hairLight);
        rect(ctx, ox + 5.5, oy + 5, 1.5, 2, C.skinShade);
        eyes(ctx, ox, oy, [10.5], p.blink);
        dot(ctx, ox + 11, oy + 8, C.blush); rect(ctx, ox + 11.5, oy + 8.5, 1, 0.5, C.mouth);
    }
}

export function makeCharacters (scene: Scene): void
{
    for (const avatar of AVATARS)
    {
        const o = OUTFITS[avatar];
        C = { ...BASE, jacket: o.jacket, jacketShade: o.jacketShade, jacketLight: o.jacketLight };
        suit = o.suit;
        makePlayerSheet(scene, avatar);
    }
    C = BASE;
    suit = null;
    makeMusea(scene);
    makeCroupier(scene);
}

function makePlayerSheet (scene: Scene, avatar: AvatarKey): void
{
    const key = `player-${avatar}`;
    const cols = IDLE_FRAMES + WALK_FRAMES;
    const poses = [...Array.from({ length: IDLE_FRAMES }, (_, i) => idlePose(i)), ...Array.from({ length: WALK_FRAMES }, (_, i) => walkPose(i))];
    makeTexture(scene, key, PLAYER_W * cols, PLAYER_H * PLAYER_DIRS.length, (ctx) => {
        PLAYER_DIRS.forEach((dir, row) => poses.forEach((pose, col) => {
            drawPlayer(ctx, col * PLAYER_W, row * PLAYER_H, dir, pose);
            outline(ctx, col * PLAYER_W, row * PLAYER_H, PLAYER_W, PLAYER_H);
        }));
    });
    PLAYER_DIRS.forEach((dir, row) => poses.forEach((_p, col) => {
        const name = col < IDLE_FRAMES ? `${dir}-idle-${col}` : `${dir}-walk-${col - IDLE_FRAMES}`;
        addFrame(scene, key, name, col * PLAYER_W, row * PLAYER_H, PLAYER_W, PLAYER_H);
    }));
    for (const dir of PLAYER_DIRS)
    {
        scene.anims.create({ key: `${key}-${dir}-idle`, frames: Array.from({ length: IDLE_FRAMES }, (_, i) => ({ key, frame: `${dir}-idle-${i}` })), frameRate: 5, repeat: -1 });
        scene.anims.create({ key: `${key}-${dir}-walk`, frames: Array.from({ length: WALK_FRAMES }, (_, i) => ({ key, frame: `${dir}-walk-${i}` })), frameRate: 11, repeat: -1 });
    }
}

/** MUSEA: an original holographic curator with an hourglass emblem. Frames: idle ×2 (sway), talk, wave. */
function makeMusea (scene: Scene): void
{
    const W = 26;
    const H = 44;
    const F = 4;
    const c1 = '#78f2eb'; const c2 = '#3fc9d6'; const c3 = '#1f8fa8'; const hi = '#e8fffd'; const deep = '#136a7e';
    makeTexture(scene, 'musea', W * F, H, (ctx) => {
        for (let f = 0; f < F; f++)
        {
            const o = f * W;
            const sway = f === 1 ? 0.5 : 0;
            rect(ctx, o + 11, 0, 4, 3, c2); rect(ctx, o + 12, 0.5, 2, 1, hi); dot(ctx, o + 11.5, 2.5, c3);
            rect(ctx, o + 8, 3, 10, 9, c2); rect(ctx, o + 9, 4, 8, 7, c1);
            rect(ctx, o + 8, 3, 10, 2, c3); rect(ctx, o + 9, 3.5, 3, 0.5, c1);
            rect(ctx, o + 7, 4, 2, 9 + sway, c3); rect(ctx, o + 17, 4, 2, 9 - sway, c3);
            rect(ctx, o + 7.5, 5, 0.5, 6, c2);
            rect(ctx, o + 10, 7, 1.5, 1.5, deep); dot(ctx, o + 10, 7, hi);
            rect(ctx, o + 14.5, 7, 1.5, 1.5, deep); dot(ctx, o + 14.5, 7, hi);
            rect(ctx, o + 11.5, 9.5, 3, 0.5, deep); dot(ctx, o + 11, 9, deep); dot(ctx, o + 14.5, 9, deep);
            dot(ctx, o + 9.5, 9, hi); dot(ctx, o + 16, 9, hi);
            rect(ctx, o + 12, 12, 2, 1, c2);
            rect(ctx, o + 8, 13, 10, 10, c2); rect(ctx, o + 9, 13, 8, 2, c1); rect(ctx, o + 8, 13, 0.5, 10, hi);
            rect(ctx, o + 11, 16, 4, 0.5, hi); rect(ctx, o + 11.5, 16.5, 3, 0.5, hi); rect(ctx, o + 12.5, 17, 1, 1.5, hi);
            rect(ctx, o + 11.5, 18.5, 3, 0.5, hi); rect(ctx, o + 11, 19, 4, 0.5, hi); dot(ctx, o + 13, 18.5, c1);
            rect(ctx, o + 6, 14, 2, 8, c3); rect(ctx, o + 6, 22, 2, 1, c1);
            if (f === 2) { rect(ctx, o + 18, 15, 5, 2, c3); rect(ctx, o + 23, 14, 2, 3, c1); dot(ctx, o + 24.5, 14, hi); }
            else if (f === 3) { rect(ctx, o + 18, 11, 2, 6, c3); rect(ctx, o + 19, 8, 2, 3, c1); dot(ctx, o + 20.5, 8, hi); }
            else { rect(ctx, o + 18, 14, 2, 8, c3); rect(ctx, o + 18, 22, 2, 1, c1); }
            const skirt = [[7, 23, 12], [6, 27, 14], [5, 31, 16], [4, 35, 18], [3, 39, 20]];
            skirt.forEach(([x, y, w], i) => {
                const sx = x + (i % 2 ? sway : -sway);
                rect(ctx, o + sx, y, w, 4, i % 2 ? c3 : c2);
                rect(ctx, o + sx + 2, y, 2, 4, c1);
                rect(ctx, o + sx + w - 3, y, 0.5, 4, deep);
                rect(ctx, o + sx + w / 2, y, 0.5, 4, hi);
            });
        }
        // Fine hologram scanlines (one device row in three dimmed) and a fade towards the projector.
        rowAlpha(ctx, (row, y) => (row % 3 === 2 ? 0.55 : 0.95) * (y > 30 ? Math.max(0, 1 - (y - 30) / 16) : 1));
    });
    for (let f = 0; f < F; f++) addFrame(scene, 'musea', String(f), f * W, 0, W, H);
    scene.anims.create({ key: 'musea-idle', frames: [0, 1].map((f) => ({ key: 'musea', frame: String(f) })), frameRate: 1.5, repeat: -1 });
    scene.anims.create({ key: 'musea-talk', frames: [2, 3, 2, 0].map((f) => ({ key: 'musea', frame: String(f) })), frameRate: 4, repeat: -1 });
}

/** Le Croupier: an amber hologram with a visor and a bow tie. Frames: idle, blink, deal, shuffle. */
function makeCroupier (scene: Scene): void
{
    const W = 24;
    const H = 40;
    const F = 4;
    const a1 = '#ffd38a'; const a2 = '#e0a85a'; const a3 = '#a8743a'; const hi = '#fff7e0'; const tie = '#b3243a'; const visor = '#3fa66f';
    makeTexture(scene, 'croupier', W * F, H, (ctx) => {
        for (let f = 0; f < F; f++)
        {
            const o = f * W;
            rect(ctx, o + 7, 2, 10, 9, a2); rect(ctx, o + 8, 3, 8, 7, a1); rect(ctx, o + 8, 3, 0.5, 7, hi);
            rect(ctx, o + 5, 2, 14, 2, visor); rect(ctx, o + 5, 3.5, 14, 0.5, '#2a7a4e'); rect(ctx, o + 7, 0, 10, 2, a3);
            if (f === 1) { rect(ctx, o + 9, 6.5, 1.5, 0.5, a3); rect(ctx, o + 13.5, 6.5, 1.5, 0.5, a3); }
            else { rect(ctx, o + 9, 6, 1.5, 1.5, a3); dot(ctx, o + 9, 6, hi); rect(ctx, o + 13.5, 6, 1.5, 1.5, a3); dot(ctx, o + 13.5, 6, hi); }
            rect(ctx, o + 10, 8.5, 4, 0.5, a3); dot(ctx, o + 9.5, 8, a3); dot(ctx, o + 14, 8, a3);
            rect(ctx, o + 6, 12, 12, 12, a2); rect(ctx, o + 9, 12, 6, 12, hi); rect(ctx, o + 6, 12, 0.5, 12, a1);
            rect(ctx, o + 10, 12, 4, 2, tie); rect(ctx, o + 9, 12, 1, 1.5, tie); rect(ctx, o + 14, 12, 1, 1.5, tie); dot(ctx, o + 11.5, 12.5, '#e85a6a');
            for (const y of [16, 18.5, 21]) dot(ctx, o + 11.75, y, a3);
            rect(ctx, o + 6, 24, 12, 12, a3); rect(ctx, o + 7, 24, 4, 12, a2); rect(ctx, o + 13, 24, 4, 12, a2);
            rect(ctx, o + 11.75, 24, 0.5, 12, a3);
            if (f <= 1) { rect(ctx, o + 4, 13, 2, 9, a2); rect(ctx, o + 18, 13, 2, 9, a2); rect(ctx, o + 4, 22, 2, 1, hi); rect(ctx, o + 18, 22, 2, 1, hi); }
            if (f === 2) { rect(ctx, o + 4, 13, 2, 9, a2); rect(ctx, o + 18, 15, 5, 2, a2); rect(ctx, o + 21, 13, 3, 4, hi); rect(ctx, o + 21.5, 13.5, 2, 3, '#3a1f4a'); }
            if (f === 3) { rect(ctx, o + 4, 16, 4, 2, a2); rect(ctx, o + 16, 16, 4, 2, a2); rect(ctx, o + 9, 18, 6, 4, hi); rect(ctx, o + 9.5, 18.5, 5, 3, '#3a1f4a'); rect(ctx, o + 10.5, 19, 3, 0.5, a1); }
        }
        rowAlpha(ctx, (row, y) => (row % 3 === 2 ? 0.65 : 0.97) * (y > 30 ? Math.max(0, 1 - (y - 30) / 12) : 1));
    });
    for (let f = 0; f < F; f++) addFrame(scene, 'croupier', String(f), f * W, 0, W, H);
    scene.anims.create({ key: 'croupier-idle', frames: [0, 0, 0, 0, 0, 0, 1, 0].map((f) => ({ key: 'croupier', frame: String(f) })), frameRate: 4, repeat: -1 });
    scene.anims.create({ key: 'croupier-deal', frames: [2, 2, 0].map((f) => ({ key: 'croupier', frame: String(f) })), frameRate: 6, repeat: 0 });
    scene.anims.create({ key: 'croupier-shuffle', frames: [3, 0, 3, 0, 3, 0].map((f) => ({ key: 'croupier', frame: String(f) })), frameRate: 8, repeat: 0 });
}
