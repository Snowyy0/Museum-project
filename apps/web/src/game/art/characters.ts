import type { Scene } from 'phaser';
import type { MascotMood } from '@musea/shared/receptionist';
import { makeTexture, rect, px, type Ctx } from './canvas';

// Original characters: the time-travelling visitor and MUSEA, the holographic guide.

export const PLAYER_W = 16;
export const PLAYER_H = 24;
export const PLAYER_DIRS = ['down', 'up', 'side'] as const;
export type PlayerDir = (typeof PLAYER_DIRS)[number];

const C = {
    hair: '#4a2a18', hairLight: '#6e4024', skin: '#f2c29b', skinShade: '#d39a72', eye: '#1b1b2a',
    jacket: '#a8442c', jacketShade: '#7a2f1e', shirt: '#eadbb8', pants: '#2f3b63', pantsShade: '#202a49',
    shoe: '#2a1810', pack: '#7a5636', packShade: '#563b23', buckle: '#ffd38a'
};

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
    const cols = POSES.length;
    makeTexture(scene, 'player', PLAYER_W * cols, PLAYER_H * PLAYER_DIRS.length, (ctx) => {
        PLAYER_DIRS.forEach((dir, row) => POSES.forEach((pose, col) => drawPlayer(ctx, col * PLAYER_W, row * PLAYER_H, dir, pose)));
    });
    const tex = scene.textures.get('player');
    PLAYER_DIRS.forEach((dir, row) => POSES.forEach((_p, col) => {
        const name = col < 2 ? `${dir}-idle-${col}` : `${dir}-walk-${col - 2}`;
        tex.add(name, 0, col * PLAYER_W, row * PLAYER_H, PLAYER_W, PLAYER_H);
    }));
    for (const dir of PLAYER_DIRS)
    {
        scene.anims.create({ key: `player-${dir}-idle`, frames: [0, 1].map((i) => ({ key: 'player', frame: `${dir}-idle-${i}` })), frameRate: 2, repeat: -1 });
        scene.anims.create({ key: `player-${dir}-walk`, frames: [0, 1, 2, 3].map((i) => ({ key: 'player', frame: `${dir}-walk-${i}` })), frameRate: 8, repeat: -1 });
    }

    makeMusea(scene);
}

type MuseaPose = 'idle' | 'wave' | 'talk0' | 'talk1' | 'think' | 'celebrate';
const MUSEA_POSES: readonly MuseaPose[] = ['idle', 'wave', 'talk0', 'talk1', 'think', 'celebrate'];

/** MUSEA: an original holographic receptionist with an hourglass emblem and six expressive poses. */
function makeMusea (scene: Scene): void
{
    const W = 26;
    const H = 44;
    const totalW = W * MUSEA_POSES.length;
    makeTexture(scene, 'musea', totalW, H, (ctx) => {
        MUSEA_POSES.forEach((pose, idx) => drawMusea(ctx, idx * W, pose));
        // Hologram scanlines and fade towards the projector.
        const img = ctx.getImageData(0, 0, totalW, H);
        for (let y = 0; y < H; y++)
        {
            const fade = y > 30 ? 1 - (y - 30) / 18 : 1;
            const line = y % 2 === 1 ? 0.62 : 0.92;
            for (let x = 0; x < totalW; x++)
            {
                const i = (y * totalW + x) * 4 + 3;
                img.data[i] = Math.round(img.data[i] * line * fade);
            }
        }
        ctx.putImageData(img, 0, 0);
    });
    const tex = scene.textures.get('musea');
    MUSEA_POSES.forEach((_pose, idx) => tex.add(String(idx), 0, idx * W, 0, W, H));
    scene.anims.create({ key: 'musea-idle', frames: [{ key: 'musea', frame: '0' }], frameRate: 1, repeat: -1 });
    scene.anims.create({ key: 'musea-wave', frames: [{ key: 'musea', frame: '0' }, { key: 'musea', frame: '1' }], frameRate: 3, repeat: -1 });
    scene.anims.create({ key: 'musea-talk', frames: [{ key: 'musea', frame: '2' }, { key: 'musea', frame: '3' }], frameRate: 5, repeat: -1 });
    scene.anims.create({ key: 'musea-think', frames: [{ key: 'musea', frame: '4' }, { key: 'musea', frame: '0' }], frameRate: 2, repeat: -1 });
    scene.anims.create({ key: 'musea-curious', frames: [{ key: 'musea', frame: '4' }], frameRate: 1, repeat: -1 });
    scene.anims.create({ key: 'musea-celebrate', frames: [{ key: 'musea', frame: '5' }, { key: 'musea', frame: '1' }], frameRate: 4, repeat: -1 });
}

function drawMusea (ctx: Ctx, o = 0, pose: MuseaPose = 'idle'): void
{
    const c1 = '#78f2eb';
    const c2 = '#3fc9d6';
    const c3 = '#1f8fa8';
    const hi = '#e8fffd';
    const gold = '#ffd38a';
    const headShift = pose === 'celebrate' ? -1 : 0;

    // Crown / antenna crest
    rect(ctx, o + 11, 0, 4, 3, c2);
    rect(ctx, o + 12, 0, 2, 1, pose === 'celebrate' ? gold : hi);

    // Head & holographic bob hair
    rect(ctx, o + 8, 3 + headShift, 10, 9, c2);
    rect(ctx, o + 9, 4 + headShift, 8, 7, c1);
    rect(ctx, o + 8, 3 + headShift, 10, 2, c3);
    rect(ctx, o + 7, 4 + headShift, 2, 9, c3);
    rect(ctx, o + 17, 4 + headShift, 2, 9, c3);

    // Expressive eyes
    if (pose === 'celebrate')
    {
        rect(ctx, o + 10, 6 + headShift, 2, 1, hi);
        rect(ctx, o + 14, 6 + headShift, 2, 1, hi);
        px(ctx, o + 9, 7 + headShift, hi);
        px(ctx, o + 16, 7 + headShift, hi);
    }
    else if (pose === 'think')
    {
        rect(ctx, o + 11, 6 + headShift, 1, 1, hi);
        rect(ctx, o + 15, 6 + headShift, 1, 1, hi);
        // Floating thought dots above crown
        px(ctx, o + 19, 2, hi);
        px(ctx, o + 21, 1, c1);
        px(ctx, o + 23, 2, gold);
    }
    else
    {
        rect(ctx, o + 10, 7 + headShift, 1, 1, hi);
        rect(ctx, o + 15, 7 + headShift, 1, 1, hi);
    }

    // Expressive mouth
    if (pose === 'talk0')
    {
        rect(ctx, o + 11, 9 + headShift, 4, 2, c3);
        rect(ctx, o + 12, 9 + headShift, 2, 1, hi);
    }
    else if (pose === 'talk1' || pose === 'celebrate')
    {
        rect(ctx, o + 11, 9 + headShift, 4, 1, c3);
        px(ctx, o + 10, 8 + headShift, c3);
        px(ctx, o + 15, 8 + headShift, c3);
    }
    else if (pose === 'think')
    {
        rect(ctx, o + 12, 9 + headShift, 2, 1, c3);
    }
    else
    {
        rect(ctx, o + 11, 9 + headShift, 4, 1, c2);
    }

    // Neck & torso with hourglass emblem
    rect(ctx, o + 12, 12, 2, 1, c2);
    rect(ctx, o + 8, 13, 10, 10, c2);
    rect(ctx, o + 9, 13, 8, 2, c1);
    const emblem = pose === 'celebrate' ? gold : hi;
    rect(ctx, o + 11, 16, 4, 1, emblem);
    rect(ctx, o + 12, 17, 2, 2, emblem);
    rect(ctx, o + 11, 19, 4, 1, emblem);

    // Left arm
    if (pose === 'celebrate')
    {
        rect(ctx, o + 6, 10, 2, 6, c3);
        rect(ctx, o + 5, 7, 2, 3, c1);
        px(ctx, o + 4, 5, gold);
    }
    else if (pose === 'think')
    {
        rect(ctx, o + 6, 14, 2, 5, c3);
        rect(ctx, o + 8, 12, 3, 2, c1);
    }
    else if (pose === 'talk1')
    {
        rect(ctx, o + 5, 14, 3, 2, c3);
        rect(ctx, o + 3, 13, 2, 3, c1);
    }
    else
    {
        rect(ctx, o + 6, 14, 2, 8, c3);
        rect(ctx, o + 6, 22, 2, 1, c1);
    }

    // Right arm
    if (pose === 'wave' || pose === 'celebrate')
    {
        rect(ctx, o + 18, 11, 2, 6, c3);
        rect(ctx, o + 19, 8, 2, 3, c1);
        if (pose === 'celebrate') px(ctx, o + 21, 5, gold);
    }
    else if (pose === 'talk0')
    {
        rect(ctx, o + 18, 13, 4, 2, c3);
        rect(ctx, o + 22, 11, 2, 3, c1);
    }
    else if (pose === 'think')
    {
        rect(ctx, o + 18, 14, 2, 7, c3);
        rect(ctx, o + 18, 21, 2, 1, c1);
    }
    else
    {
        rect(ctx, o + 18, 15, 5, 2, c3);
        rect(ctx, o + 23, 14, 2, 3, c1);
    }

    // Holographic skirt
    const skirt = [[7, 23, 12], [6, 27, 14], [5, 31, 16], [4, 35, 18], [3, 39, 20]];
    skirt.forEach(([x, y, w], i) => { rect(ctx, o + x, y, w, 4, i % 2 ? c3 : c2); rect(ctx, o + x + 2, y, 2, 4, c1); });
}

const MOOD_TO_POSE: Record<MascotMood, MuseaPose> = {
    idle: 'idle',
    wave: 'wave',
    talk: 'talk0',
    think: 'think',
    curious: 'think',
    celebrate: 'celebrate'
};

const portraits = new Map<MascotMood, string>();

export function getMuseaMoodPortrait (mood: MascotMood = 'wave'): string | undefined
{
    const cached = portraits.get(mood);
    if (cached) return cached;
    try
    {
        const canvas = document.createElement('canvas');
        canvas.width = 26;
        canvas.height = 44;
        const ctx = canvas.getContext('2d');
        if (!ctx) return undefined;
        drawMusea(ctx, 0, MOOD_TO_POSE[mood]);
        const url = canvas.toDataURL();
        portraits.set(mood, url);
        return url;
    }
    catch { return undefined; }
}

export function getMuseaPortrait (): string | undefined
{
    return getMuseaMoodPortrait('wave');
}
