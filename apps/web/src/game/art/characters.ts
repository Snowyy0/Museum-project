import type { Scene } from 'phaser';
import { makeTexture, rect, px, type Ctx } from './canvas';

// Original characters: the time-travelling visitor and MUSEA, the holographic guide.

export const PLAYER_W = 16;
export const PLAYER_H = 24;
export const PLAYER_DIRS = ['down', 'up', 'side'] as const;
export type PlayerDir = (typeof PLAYER_DIRS)[number];

const BASE = {
    hair: '#4a2a18', hairLight: '#6e4024', skin: '#f2c29b', skinShade: '#d39a72', eye: '#1b1b2a',
    jacket: '#a8442c', jacketShade: '#7a2f1e', shirt: '#eadbb8', pants: '#2f3b63', pantsShade: '#202a49',
    shoe: '#2a1810', pack: '#7a5636', packShade: '#563b23', buckle: '#ffd38a'
};

/** Casino-themed outfits: one per card suit, with the suit on the chest. */
export const AVATARS = ['voyageur', 'pique', 'coeur', 'carreau', 'trefle'] as const;
export type AvatarKey = (typeof AVATARS)[number];
const OUTFITS: Record<AvatarKey, { jacket: string; jacketShade: string; suit: string | null; suitColor: string }> = {
    voyageur: { jacket: BASE.jacket, jacketShade: BASE.jacketShade, suit: null, suitColor: '#fff' },
    pique: { jacket: '#2b2b3a', jacketShade: '#1a1a24', suit: 'spade', suitColor: '#fff1d5' },
    coeur: { jacket: '#b3243a', jacketShade: '#7e1626', suit: 'heart', suitColor: '#fff1d5' },
    carreau: { jacket: '#d0641f', jacketShade: '#9a4512', suit: 'diamond', suitColor: '#fff1d5' },
    trefle: { jacket: '#1f7a46', jacketShade: '#145431', suit: 'club', suitColor: '#fff1d5' }
};
const SUITS: Record<string, number[][]> = {
    spade: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
    heart: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
    diamond: [[1, 0], [0, 1], [2, 1], [1, 2], [1, 1]],
    club: [[1, 0], [0, 1], [2, 1], [1, 1], [1, 2]]
};
let C = BASE;

interface Pose { bob: number; liftL: number; liftR: number; armL: number; armR: number; stride: number }

// idle0, idle1, walk0..walk3
const POSES: Pose[] = [
    { bob: 0, liftL: 0, liftR: 0, armL: 0, armR: 0, stride: 0 },
    { bob: 1, liftL: 0, liftR: 0, armL: 0, armR: 0, stride: 0 },
    { bob: 0, liftL: 2, liftR: 0, armL: 1, armR: -1, stride: 2 },
    { bob: -1, liftL: 0, liftR: 0, armL: 0, armR: 0, stride: 0 },
    { bob: 0, liftL: 0, liftR: 2, armL: -1, armR: 1, stride: -2 },
    { bob: -1, liftL: 0, liftR: 0, armL: 0, armR: 0, stride: 0 }
];

function legs (ctx: Ctx, ox: number, oy: number, p: Pose, side: boolean): void
{
    if (side)
    {
        const a = p.stride;
        rect(ctx, ox + 6 - a, oy + 16, 3, 6, C.pantsShade);
        rect(ctx, ox + 6 - a, oy + 22, 4, 2, C.shoe);
        rect(ctx, ox + 7 + a, oy + 16, 3, 6, C.pants);
        rect(ctx, ox + 7 + a, oy + 22, 4, 2, C.shoe);
        return;
    }
    rect(ctx, ox + 5, oy + 16, 3, 6 - p.liftL, C.pants);
    rect(ctx, ox + 5, oy + 22 - p.liftL, 3, 2, C.shoe);
    rect(ctx, ox + 8, oy + 16, 3, 6 - p.liftR, C.pantsShade);
    rect(ctx, ox + 8, oy + 22 - p.liftR, 3, 2, C.shoe);
}

let suit: string | null = null;
let suitColor = '#fff';

function drawPlayer (ctx: Ctx, ox: number, oy0: number, dir: PlayerDir, p: Pose): void
{
    legs(ctx, ox, oy0, p, dir === 'side');
    const oy = oy0 + p.bob;
    if (dir === 'down')
    {
        rect(ctx, ox + 4, oy + 1, 8, 3, C.hair);
        rect(ctx, ox + 3, oy + 2, 1, 5, C.hair);
        rect(ctx, ox + 12, oy + 2, 1, 5, C.hair);
        rect(ctx, ox + 4, oy + 4, 8, 5, C.skin);
        rect(ctx, ox + 4, oy + 4, 8, 1, C.hair);
        rect(ctx, ox + 5, oy + 5, 2, 1, C.hair);
        rect(ctx, ox + 9, oy + 5, 1, 1, C.hair);
        px(ctx, ox + 6, oy + 0, C.hairLight); px(ctx, ox + 9, oy + 0, C.hair);
        rect(ctx, ox + 5, oy + 6, 1, 2, C.eye);
        rect(ctx, ox + 10, oy + 6, 1, 2, C.eye);
        rect(ctx, ox + 4, oy + 8, 8, 1, C.skinShade);
        rect(ctx, ox + 7, oy + 9, 2, 1, C.skinShade);
        rect(ctx, ox + 4, oy + 10, 8, 6, C.jacket);
        rect(ctx, ox + 7, oy + 10, 2, 3, C.shirt);
        rect(ctx, ox + 5, oy + 10, 1, 5, C.packShade);
        rect(ctx, ox + 10, oy + 10, 1, 5, C.packShade);
        rect(ctx, ox + 4, oy + 15, 8, 1, C.jacketShade);
        rect(ctx, ox + 2, oy + 10 + p.armL, 2, 5, C.jacket);
        rect(ctx, ox + 2, oy + 15 + p.armL, 2, 1, C.skin);
        rect(ctx, ox + 12, oy + 10 + p.armR, 2, 5, C.jacketShade);
        rect(ctx, ox + 12, oy + 15 + p.armR, 2, 1, C.skin);
        if (suit) for (const [x, y] of SUITS[suit]) px(ctx, ox + 7 + x, oy + 12 + y, suitColor);
    }
    else if (dir === 'up')
    {
        rect(ctx, ox + 4, oy + 1, 8, 8, C.hair);
        rect(ctx, ox + 3, oy + 2, 1, 6, C.hair);
        rect(ctx, ox + 12, oy + 2, 1, 6, C.hair);
        rect(ctx, ox + 6, oy + 2, 3, 1, C.hairLight);
        rect(ctx, ox + 7, oy + 9, 2, 1, C.skinShade);
        rect(ctx, ox + 4, oy + 10, 8, 6, C.jacket);
        rect(ctx, ox + 4, oy + 10, 8, 6, C.pack);
        rect(ctx, ox + 4, oy + 10, 8, 2, C.packShade);
        rect(ctx, ox + 7, oy + 12, 2, 1, C.buckle);
        rect(ctx, ox + 5, oy + 14, 6, 1, C.packShade);
        rect(ctx, ox + 2, oy + 10 + p.armR, 2, 5, C.jacketShade);
        rect(ctx, ox + 2, oy + 15 + p.armR, 2, 1, C.skin);
        rect(ctx, ox + 12, oy + 10 + p.armL, 2, 5, C.jacket);
        rect(ctx, ox + 12, oy + 15 + p.armL, 2, 1, C.skin);
    }
    else
    {
        rect(ctx, ox + 5, oy + 1, 7, 3, C.hair);
        rect(ctx, ox + 4, oy + 2, 3, 7, C.hair);
        px(ctx, ox + 8, oy + 0, C.hairLight);
        rect(ctx, ox + 7, oy + 4, 6, 5, C.skin);
        rect(ctx, ox + 7, oy + 4, 6, 1, C.hair);
        rect(ctx, ox + 11, oy + 6, 1, 2, C.eye);
        px(ctx, ox + 13, oy + 7, C.skinShade);
        rect(ctx, ox + 7, oy + 8, 5, 1, C.skinShade);
        rect(ctx, ox + 3, oy + 10, 4, 6, C.pack);
        rect(ctx, ox + 3, oy + 10, 4, 1, C.packShade);
        rect(ctx, ox + 6, oy + 10, 5, 6, C.jacket);
        rect(ctx, ox + 6, oy + 15, 5, 1, C.jacketShade);
        rect(ctx, ox + 7 + p.stride / 2, oy + 11, 2, 5, C.jacketShade);
        rect(ctx, ox + 7 + p.stride / 2, oy + 16, 2, 1, C.skin);
    }
}

export function makeCharacters (scene: Scene): void
{
    for (const avatar of AVATARS)
    {
        const o = OUTFITS[avatar];
        C = { ...BASE, jacket: o.jacket, jacketShade: o.jacketShade };
        suit = o.suit;
        suitColor = o.suitColor;
        makePlayerSheet(scene, avatar);
    }
    C = BASE;
    makeMusea(scene);
    makeCroupier(scene);
}

function makePlayerSheet (scene: Scene, avatar: AvatarKey): void
{
    const key = `player-${avatar}`;
    const cols = POSES.length;
    makeTexture(scene, key, PLAYER_W * cols, PLAYER_H * PLAYER_DIRS.length, (ctx) => {
        PLAYER_DIRS.forEach((dir, row) => POSES.forEach((pose, col) => drawPlayer(ctx, col * PLAYER_W, row * PLAYER_H, dir, pose)));
    });
    const tex = scene.textures.get(key);
    PLAYER_DIRS.forEach((dir, row) => POSES.forEach((_p, col) => {
        const name = col < 2 ? `${dir}-idle-${col}` : `${dir}-walk-${col - 2}`;
        tex.add(name, 0, col * PLAYER_W, row * PLAYER_H, PLAYER_W, PLAYER_H);
    }));
    for (const dir of PLAYER_DIRS)
    {
        scene.anims.create({ key: `${key}-${dir}-idle`, frames: [0, 1].map((i) => ({ key, frame: `${dir}-idle-${i}` })), frameRate: 2, repeat: -1 });
        scene.anims.create({ key: `${key}-${dir}-walk`, frames: [0, 1, 2, 3].map((i) => ({ key, frame: `${dir}-walk-${i}` })), frameRate: 8, repeat: -1 });
    }
}

/** Le Croupier: an amber hologram with a visor and a bow tie. Frames: idle, deal (arm out), shuffle. */
function makeCroupier (scene: Scene): void
{
    const W = 24;
    const H = 40;
    const a1 = '#ffd38a'; const a2 = '#e0a85a'; const a3 = '#a8743a'; const hi = '#fff7e0'; const tie = '#b3243a';
    makeTexture(scene, 'croupier', W * 3, H, (ctx) => {
        for (let f = 0; f < 3; f++)
        {
            const o = f * W;
            rect(ctx, o + 7, 2, 10, 9, a2); rect(ctx, o + 8, 3, 8, 7, a1);
            rect(ctx, o + 5, 2, 14, 2, '#3fa66f'); rect(ctx, o + 7, 0, 10, 2, a3);
            rect(ctx, o + 9, 6, 1, 1, hi); rect(ctx, o + 14, 6, 1, 1, hi); rect(ctx, o + 10, 8, 4, 1, a3);
            rect(ctx, o + 6, 12, 12, 12, a2); rect(ctx, o + 9, 12, 6, 12, hi);
            rect(ctx, o + 10, 12, 4, 2, tie); px(ctx, o + 9, 12, tie); px(ctx, o + 14, 12, tie);
            rect(ctx, o + 11, 16, 2, 1, a3); rect(ctx, o + 11, 19, 2, 1, a3);
            rect(ctx, o + 6, 24, 12, 12, a3); rect(ctx, o + 7, 24, 4, 12, a2); rect(ctx, o + 13, 24, 4, 12, a2);
            if (f === 0) { rect(ctx, o + 4, 13, 2, 9, a2); rect(ctx, o + 18, 13, 2, 9, a2); }
            if (f === 1) { rect(ctx, o + 4, 13, 2, 9, a2); rect(ctx, o + 18, 15, 5, 2, a2); rect(ctx, o + 21, 13, 3, 4, hi); }
            if (f === 2) { rect(ctx, o + 4, 16, 4, 2, a2); rect(ctx, o + 16, 16, 4, 2, a2); rect(ctx, o + 9, 18, 6, 4, hi); rect(ctx, o + 10, 19, 4, 2, '#3a1f4a'); }
        }
        const img = ctx.getImageData(0, 0, W * 3, H);
        for (let y = 0; y < H; y++)
        {
            const fade = y > 30 ? 1 - (y - 30) / 14 : 1;
            for (let x = 0; x < W * 3; x++) { const i = (y * W * 3 + x) * 4 + 3; img.data[i] = Math.round(img.data[i] * (y % 2 ? 0.7 : 0.95) * fade); }
        }
        ctx.putImageData(img, 0, 0);
    });
    const tex = scene.textures.get('croupier');
    for (let f = 0; f < 3; f++) tex.add(String(f), 0, f * W, 0, W, H);
    scene.anims.create({ key: 'croupier-idle', frames: [{ key: 'croupier', frame: '0' }], frameRate: 1, repeat: -1 });
    scene.anims.create({ key: 'croupier-deal', frames: [{ key: 'croupier', frame: '1' }, { key: 'croupier', frame: '0' }], frameRate: 4, repeat: 0 });
    scene.anims.create({ key: 'croupier-shuffle', frames: [{ key: 'croupier', frame: '2' }, { key: 'croupier', frame: '0' }], frameRate: 6, repeat: 3 });
}

/** MUSEA: an original holographic curator with an hourglass emblem. Two frames: welcome and wave. */
function makeMusea (scene: Scene): void
{
    const W = 26;
    const H = 44;
    const c1 = '#78f2eb'; const c2 = '#3fc9d6'; const c3 = '#1f8fa8'; const hi = '#e8fffd';
    makeTexture(scene, 'musea', W * 2, H, (ctx) => {
        for (let f = 0; f < 2; f++)
        {
            const o = f * W;
            rect(ctx, o + 11, 0, 4, 3, c2); rect(ctx, o + 12, 0, 2, 1, hi);
            rect(ctx, o + 8, 3, 10, 9, c2);
            rect(ctx, o + 9, 4, 8, 7, c1);
            rect(ctx, o + 8, 3, 10, 2, c3);
            rect(ctx, o + 7, 4, 2, 9, c3); rect(ctx, o + 17, 4, 2, 9, c3);
            rect(ctx, o + 10, 7, 1, 1, hi); rect(ctx, o + 15, 7, 1, 1, hi);
            rect(ctx, o + 11, 9, 4, 1, c2);
            rect(ctx, o + 12, 12, 2, 1, c2);
            rect(ctx, o + 8, 13, 10, 10, c2);
            rect(ctx, o + 9, 13, 8, 2, c1);
            rect(ctx, o + 11, 16, 4, 1, hi); rect(ctx, o + 12, 17, 2, 2, hi); rect(ctx, o + 11, 19, 4, 1, hi);
            rect(ctx, o + 6, 14, 2, 8, c3); rect(ctx, o + 6, 22, 2, 1, c1);
            if (f === 0) { rect(ctx, o + 18, 15, 5, 2, c3); rect(ctx, o + 23, 14, 2, 3, c1); }
            else { rect(ctx, o + 18, 11, 2, 6, c3); rect(ctx, o + 19, 8, 2, 3, c1); }
            const skirt = [[7, 23, 12], [6, 27, 14], [5, 31, 16], [4, 35, 18], [3, 39, 20]];
            skirt.forEach(([x, y, w], i) => { rect(ctx, o + x, y, w, 4, i % 2 ? c3 : c2); rect(ctx, o + x + 2, y, 2, 4, c1); });
        }
        // Hologram scanlines and fade towards the projector.
        const img = ctx.getImageData(0, 0, W * 2, H);
        for (let y = 0; y < H; y++)
        {
            const fade = y > 30 ? 1 - (y - 30) / 18 : 1;
            const line = y % 2 === 1 ? 0.62 : 0.92;
            for (let x = 0; x < W * 2; x++)
            {
                const i = (y * W * 2 + x) * 4 + 3;
                img.data[i] = Math.round(img.data[i] * line * fade);
            }
        }
        ctx.putImageData(img, 0, 0);
    });
    const tex = scene.textures.get('musea');
    tex.add('0', 0, 0, 0, W, H);
    tex.add('1', 0, W, 0, W, H);
    scene.anims.create({ key: 'musea-idle', frames: [{ key: 'musea', frame: '0' }], frameRate: 1, repeat: -1 });
    scene.anims.create({ key: 'musea-talk', frames: [{ key: 'musea', frame: '0' }, { key: 'musea', frame: '1' }], frameRate: 3, repeat: -1 });
}
