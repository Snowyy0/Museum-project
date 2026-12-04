import type { Scene } from 'phaser';
import { WINGS, type Wing } from '@musea/shared';
import { makeTexture, rect, px, dot, poly, ellipse, arch, vgradient, line, shade, toCss, seeded, type Ctx, type Pt } from './canvas';
import { corner, rightWall, leftWall, GRID, WALL_H } from '../iso';

export const LOBBY_DOOR_X = [84, 196, 444, 556];
export const LOBBY_FLOOR_Y = 206;

function lobbyDoor (ctx: Ctx, cx: number, wing: Wing): void
{
    const top = 76;
    const accent = toCss(wing.accent);
    arch(ctx, cx, top - 8, 48, LOBBY_FLOOR_Y, '#3b2218');
    arch(ctx, cx, top - 4, 44, LOBBY_FLOOR_Y, '#59362e');
    arch(ctx, cx, top, 40, LOBBY_FLOOR_Y, accent);
    arch(ctx, cx, top + 4, 36, LOBBY_FLOOR_Y, shade(accent, -0.55));
    // Inside: a glimpse of the wing.
    arch(ctx, cx, top + 6, 34, LOBBY_FLOOR_Y, '#0d0b18');
    vgradient(ctx, cx - 30, top + 40, 60, LOBBY_FLOOR_Y - top - 40, shade(accent, -0.8), shade(accent, -0.45), 10);
    for (let i = 0; i < 5; i++) rect(ctx, cx - 26 + i * 12, LOBBY_FLOOR_Y - 18 - (i % 2) * 6, 8, 10 + (i % 2) * 6, shade(accent, -0.25));
    rect(ctx, cx - 34, LOBBY_FLOOR_Y - 4, 68, 4, shade(accent, -0.6));
    // Rivets and keystone.
    for (let y = top + 44; y < LOBBY_FLOOR_Y - 4; y += 12) { px(ctx, cx - 43, y, '#a87850'); px(ctx, cx + 42, y, '#a87850'); }
    rect(ctx, cx - 5, top - 10, 10, 8, '#a87850'); rect(ctx, cx - 3, top - 8, 6, 4, accent);
    // Sign plate for the year range (text is added by the scene).
    rect(ctx, cx - 42, 44, 84, 18, '#a87850'); rect(ctx, cx - 40, 46, 80, 14, '#2b1a14');
}

export function makeLobbyBackground (scene: Scene): void
{
    makeTexture(scene, 'lobby-bg', 640, 360, (ctx) => {
        // Upper gallery and night windows.
        rect(ctx, 0, 0, 640, LOBBY_FLOOR_Y, '#3a2620');
        for (let y = 50; y < LOBBY_FLOOR_Y; y += 8) for (let x = (y / 8) % 2 ? 0 : 12; x < 640; x += 24) rect(ctx, x, y, 23, 7, (x + y) % 3 ? '#43302a' : '#3d2b25');
        const rnd = seeded(2046);
        for (let k = 0; k < 900; k++) dot(ctx, rnd() * 640, 50 + rnd() * (LOBBY_FLOOR_Y - 80), rnd() < 0.5 ? '#4e3a32' : '#32221d');
        rect(ctx, 0, 0, 640, 40, '#2b1c17');
        for (let x = 8; x < 640; x += 40)
        {
            arch(ctx, x + 16, 4, 12, 34, '#14193a');
            rect(ctx, x + 14, 10, 1, 24, '#2b3466'); rect(ctx, x + 6, 20, 20, 1, '#2b3466');
            px(ctx, x + 10, 14, '#ffe7a8'); px(ctx, x + 22, 26, '#ffffff');
        }
        rect(ctx, 0, 34, 640, 4, '#a87850');
        for (let x = 2; x < 640; x += 8) rect(ctx, x, 38, 3, 8, '#c9a77a');
        rect(ctx, 0, 46, 640, 3, '#8a6a46');
        // Pillars.
        for (const x of [16, 132, 248, 380, 492, 604]) { rect(ctx, x, 49, 20, LOBBY_FLOOR_Y - 49, '#5a4234'); rect(ctx, x + 2, 49, 4, LOBBY_FLOOR_Y - 49, '#6e5444'); rect(ctx, x - 2, 49, 24, 6, '#a87850'); rect(ctx, x - 2, LOBBY_FLOOR_Y - 8, 24, 8, '#4a342a'); }
        // Wainscot.
        rect(ctx, 0, LOBBY_FLOOR_Y - 30, 640, 30, '#59362e');
        for (let x = 0; x < 640; x += 32) rect(ctx, x + 2, LOBBY_FLOOR_Y - 26, 28, 22, '#4a2b24');
        rect(ctx, 0, LOBBY_FLOOR_Y - 32, 640, 3, '#a87850');
        // Central banner.
        rect(ctx, 252, 54, 136, 58, '#a87850'); rect(ctx, 255, 57, 130, 52, '#2c1838'); rect(ctx, 258, 60, 124, 46, '#3a1f4a');
        // Hourglass emblem: two glass bulbs, sand and brass caps.
        rect(ctx, 314.5, 59, 11, 1, '#ffd38a'); rect(ctx, 314.5, 69.5, 11, 1, '#ffd38a');
        poly(ctx, [{ x: 315.5, y: 60 }, { x: 324.5, y: 60 }, { x: 320.5, y: 65 }, { x: 319.5, y: 65 }], '#5a3a6a');
        poly(ctx, [{ x: 319.5, y: 65 }, { x: 320.5, y: 65 }, { x: 324.5, y: 69.5 }, { x: 315.5, y: 69.5 }], '#5a3a6a');
        poly(ctx, [{ x: 317, y: 61 }, { x: 323, y: 61 }, { x: 320.5, y: 64 }, { x: 319.5, y: 64 }], '#ffd38a');
        poly(ctx, [{ x: 319.5, y: 67 }, { x: 320.5, y: 67 }, { x: 323.5, y: 69.5 }, { x: 316.5, y: 69.5 }], '#ffd38a');
        line(ctx, 320, 64, 320, 67, '#fff1c4');
        // Doors.
        WINGS.forEach((w, i) => lobbyDoor(ctx, LOBBY_DOOR_X[i], w));
        // Rear alcove behind MUSEA.
        arch(ctx, 320, 118, 36, LOBBY_FLOOR_Y, '#2a1a1a'); arch(ctx, 320, 124, 30, LOBBY_FLOOR_Y, '#1a2a33');
        vgradient(ctx, 292, 150, 56, 56, '#122a33', '#1f4a55', 6);
        // Floor with perspective rows.
        let y = LOBBY_FLOOR_Y;
        let row = 0;
        while (y < 360)
        {
            const h = 9 + row;
            const w = 28 + row * 2;
            const offset = (row % 2) * (w / 2) - ((640 / 2) % w);
            for (let x = offset - w; x < 640; x += w) rect(ctx, x, y, w - 1, h - 1, (Math.floor((x - offset) / w) + row) % 2 ? '#d9c49d' : '#c4a97f');
            rect(ctx, 0, y + h - 1, 640, 1, '#9c7f57');
            if (row % 3 === 2) rect(ctx, 0, y + h - 1, 640, 1, '#a87850');
            y += h;
            row++;
        }
        // Marble veins and a soft reflection of the doors on the polished floor.
        for (let k = 0; k < 70; k++)
        {
            const x = rnd() * 640; const y = LOBBY_FLOOR_Y + 4 + rnd() * 150; const len = 4 + rnd() * 10;
            line(ctx, x, y, x + len, y + (rnd() - 0.5) * 3, rnd() < 0.5 ? '#b89a70' : '#e6d4b0');
        }
        WINGS.forEach((w, i) => { for (let r = 0; r < 14; r += 1) rect(ctx, LOBBY_DOOR_X[i] - 26 + r, LOBBY_FLOOR_Y + 1 + r * 0.8, 52 - 2 * r, 0.5, shade(toCss(w.accent), -0.1 - r * 0.04) + '40'); });

        // Burgundy runner to the guide.
        poly(ctx, [{ x: 298, y: 214 }, { x: 342, y: 214 }, { x: 372, y: 360 }, { x: 268, y: 360 }], '#a87850');
        poly(ctx, [{ x: 301, y: 214 }, { x: 339, y: 214 }, { x: 368, y: 360 }, { x: 272, y: 360 }], '#7a1f2b');
        poly(ctx, [{ x: 306, y: 214 }, { x: 334, y: 214 }, { x: 360, y: 360 }, { x: 280, y: 360 }], '#8e2a36');
        rect(ctx, 308, 290, 24, 3, '#ffd38a'); rect(ctx, 312, 293, 16, 3, '#ffd38a'); rect(ctx, 317, 296, 6, 8, '#ffd38a'); rect(ctx, 312, 304, 16, 3, '#ffd38a'); rect(ctx, 308, 307, 24, 3, '#ffd38a');
        // Projector basin for MUSEA.
        ellipse(ctx, 320, 216, 46, 12, '#5a4a40'); ellipse(ctx, 320, 213, 44, 10, '#8a7a6a'); ellipse(ctx, 320, 212, 36, 7, '#1f4a55'); ellipse(ctx, 320, 212, 26, 4, '#3fc9d6');
        // Litha coffee counter (left).
        rect(ctx, 20, 262, 92, 30, '#59362e'); rect(ctx, 20, 258, 92, 5, '#a87850'); rect(ctx, 24, 266, 84, 22, '#4a2b24');
        rect(ctx, 52, 270, 28, 12, '#0f5c3c'); rect(ctx, 56, 273, 20, 6, '#e9e4da');
        rect(ctx, 44, 228, 34, 30, '#0f5c3c'); rect(ctx, 44, 228, 34, 3, '#093a26'); rect(ctx, 48, 232, 26, 8, '#e9e4da');
        ellipse(ctx, 70, 246, 4, 4, '#f6f1e6'); line(ctx, 70, 246, 70, 243, '#b3261e');
        rect(ctx, 54, 222, 14, 6, 'rgba(207,231,223,0.6)'); rect(ctx, 56, 224, 10, 3, '#5a3214');
        rect(ctx, 54, 250, 14, 4, '#e9e4da'); rect(ctx, 57, 254, 2, 3, '#9a958c'); rect(ctx, 63, 254, 2, 3, '#9a958c');
        rect(ctx, 56, 257, 10, 1, '#e8f6ff');
        rect(ctx, 86, 244, 16, 14, '#121016'); rect(ctx, 88, 246, 12, 2, '#3fa66f'); rect(ctx, 88, 250, 8, 1, '#78f2eb'); rect(ctx, 88, 253, 10, 1, '#78f2eb');
        // Roulette alcove (right).
        arch(ctx, 576, 228, 34, 300, '#a87850'); arch(ctx, 576, 232, 30, 300, '#2c1838'); arch(ctx, 576, 238, 24, 300, '#170c22');
        rect(ctx, 546, 296, 60, 6, '#a87850');
        // Tour kiosk and collections cabinet.
        rect(ctx, 184, 270, 24, 30, '#3a2a24'); rect(ctx, 180, 258, 32, 16, '#2b2028'); rect(ctx, 182, 260, 28, 12, '#0a2a2c'); rect(ctx, 186, 263, 20, 2, '#78f2eb'); rect(ctx, 186, 267, 12, 2, '#ffd38a');
        rect(ctx, 430, 256, 36, 44, '#59362e'); rect(ctx, 433, 259, 30, 36, '#1b1420');
        rect(ctx, 433, 271, 30, 2, '#a87850'); rect(ctx, 433, 283, 30, 2, '#a87850');
        [[437, 265, '#ffd38a'], [447, 263, '#b48cff'], [456, 265, '#5fd3c4'], [439, 277, '#ff8fb1'], [452, 276, '#78c8ff'], [442, 289, '#f0c060'], [455, 288, '#9ff0b8']].forEach(([x, yy, c]) => rect(ctx, x as number, yy as number, 5, 6, c as string));
        rect(ctx, 430, 296, 36, 4, '#3b2218');
    });
}

function wallpaper (ctx: Ctx, pts: Pt[], base: string, motif: string): void
{
    poly(ctx, pts, base);
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    for (let y = Math.min(...ys); y < Math.max(...ys); y += 8)
    {
        for (let x = Math.min(...xs); x < Math.max(...xs); x += 12)
        {
            const xx = x + ((y / 8) % 2) * 6;
            if (inside(pts, xx, y))
            {
                // Fine diamond motif at device resolution, with a lighter centre.
                dot(ctx, xx, y, motif); dot(ctx, xx - 0.5, y + 0.5, motif); dot(ctx, xx + 0.5, y + 0.5, motif);
                dot(ctx, xx - 1, y + 1, motif); dot(ctx, xx + 1, y + 1, motif); dot(ctx, xx, y + 1, shade(motif, 0.25));
                dot(ctx, xx - 0.5, y + 1.5, motif); dot(ctx, xx + 0.5, y + 1.5, motif); dot(ctx, xx, y + 2, motif);
            }
        }
    }
}

function inside (pts: Pt[], x: number, y: number): boolean
{
    let ins = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++)
    {
        const a = pts[i];
        const b = pts[j];
        if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) ins = !ins;
    }
    return ins;
}

const FLOORS: Record<string, [string, string, string]> = {
    '2006-2015': ['#23264a', '#1d2040', '#ffd38a'],
    '2016-2025': ['#2a2e3a', '#232631', '#5fd3c4'],
    '2026-2035': ['#24253c', '#1e1f33', '#b48cff'],
    '2036-2046': ['#1f2a40', '#1a2336', '#f0c060']
};

export const EXIT_TILES = { from: 7.6, to: 9.8 };

export function makeRoomBackground (scene: Scene, wing: Wing): void
{
    const [floorA, floorB, inlay] = FLOORS[wing.id];
    const accent = toCss(wing.accent);
    makeTexture(scene, `room-${wing.id}`, 640, 360, (ctx) => {
        rect(ctx, 0, 0, 640, 360, '#0b0709');
        const H = WALL_H;
        // Walls.
        const rightPts = [corner(0, 0), corner(GRID, 0), rightWall(GRID, H), rightWall(0, H)];
        const leftPts = [corner(0, GRID), corner(0, 0), leftWall(0, H), leftWall(GRID, H)];
        wallpaper(ctx, rightPts, '#1c1e33', '#2a2d4a');
        wallpaper(ctx, leftPts, '#17192b', '#24263f');
        // Wainscot and cornice.
        poly(ctx, [corner(0, 0), corner(GRID, 0), rightWall(GRID, 18), rightWall(0, 18)], '#3b2218');
        poly(ctx, [corner(0, GRID), corner(0, 0), leftWall(0, 18), leftWall(GRID, 18)], '#2f1b13');
        for (let t = 0.5; t < GRID; t += 1) { poly(ctx, [rightWall(t, 4), rightWall(t + 0.8, 4), rightWall(t + 0.8, 15), rightWall(t, 15)], '#4a2b20'); poly(ctx, [leftWall(t, 4), leftWall(t + 0.8, 4), leftWall(t + 0.8, 15), leftWall(t, 15)], '#3b2218'); }
        poly(ctx, [rightWall(0, 18), rightWall(GRID, 18), rightWall(GRID, 20), rightWall(0, 20)], '#a87850');
        poly(ctx, [leftWall(0, 18), leftWall(GRID, 18), leftWall(GRID, 20), leftWall(0, 20)], '#8a6040');
        poly(ctx, [rightWall(0, H - 4), rightWall(GRID, H - 4), rightWall(GRID, H), rightWall(0, H)], '#59362e');
        poly(ctx, [leftWall(0, H - 4), leftWall(GRID, H - 4), leftWall(GRID, H), leftWall(0, H)], '#4a2b24');
        // Corner pillar.
        poly(ctx, [rightWall(-0.15, 0), rightWall(0.35, 0), rightWall(0.35, H + 6), rightWall(-0.15, H + 6)], '#4a342a');
        // Murals on the right wall.
        for (const [t0, t1] of [[1.2, 3.2], [8.6, 10.2]] as const)
        {
            poly(ctx, [rightWall(t0, 30), rightWall(t1, 30), rightWall(t1, 66), rightWall(t0, 66)], '#a87850');
            poly(ctx, [rightWall(t0 + 0.15, 33), rightWall(t1 - 0.15, 33), rightWall(t1 - 0.15, 63), rightWall(t0 + 0.15, 63)], shade(accent, -0.6));
            for (let k = 0; k < 4; k++) { const p = rightWall(t0 + 0.4 + k * 0.35, 40 + (k % 2) * 10); ellipse(ctx, p.x, p.y, 2 + (k % 2), 2 + (k % 2), shade(accent, k / 6)); }
        }
        // Big screen on the right wall (animated content is drawn by the scene).
        poly(ctx, [rightWall(4.2, 26), rightWall(7.8, 26), rightWall(7.8, 70), rightWall(4.2, 70)], '#2b2028');
        poly(ctx, [rightWall(4.35, 29), rightWall(7.65, 29), rightWall(7.65, 67), rightWall(4.35, 67)], '#061a1d');
        // Posters on the left wall.
        for (const [t0, t1] of [[1.3, 2.7], [4.2, 5.6]] as const)
        {
            poly(ctx, [leftWall(t0, 32), leftWall(t1, 32), leftWall(t1, 64), leftWall(t0, 64)], '#a87850');
            poly(ctx, [leftWall(t0 + 0.12, 34), leftWall(t1 - 0.12, 34), leftWall(t1 - 0.12, 62), leftWall(t0 + 0.12, 62)], '#2a2140');
            const c = leftWall((t0 + t1) / 2, 48);
            ellipse(ctx, c.x, c.y, 5, 5, accent); ellipse(ctx, c.x, c.y, 2, 2, '#fff1d5');
        }
        // Exit arch in the left wall.
        const { from, to } = EXIT_TILES;
        poly(ctx, [leftWall(from - 0.3, 0), leftWall(to + 0.3, 0), leftWall(to + 0.3, 58), leftWall(from - 0.3, 58)], '#a87850');
        poly(ctx, [leftWall(from - 0.15, 0), leftWall(to + 0.15, 0), leftWall(to + 0.15, 55), leftWall(from - 0.15, 55)], accent);
        poly(ctx, [leftWall(from, 0), leftWall(to, 0), leftWall(to, 46), leftWall(from, 46)], '#3a1218');
        poly(ctx, [leftWall(from + 0.2, 0), leftWall(to - 0.2, 0), leftWall(to - 0.2, 40), leftWall(from + 0.2, 40)], '#7a1f2b');
        for (let s = 0; s < 4; s++) poly(ctx, [leftWall(from + 0.2, s * 4), leftWall(to - 0.2, s * 4), leftWall(to - 0.2, s * 4 + 2), leftWall(from + 0.2, s * 4 + 2)], '#a8424f');
        // Floor tiles.
        for (let gx = 0; gx < GRID; gx++)
        {
            for (let gy = 0; gy < GRID; gy++)
            {
                const pts = [corner(gx, gy), corner(gx + 1, gy), corner(gx + 1, gy + 1), corner(gx, gy + 1)];
                poly(ctx, pts, (gx + gy) % 2 ? floorA : floorB);
                // Bevelled tile: light top edges, dark bottom edges.
                line(ctx, pts[0].x, pts[0].y + 0.5, pts[1].x - 1, pts[1].y, shade((gx + gy) % 2 ? floorA : floorB, 0.18));
                line(ctx, pts[0].x, pts[0].y + 0.5, pts[3].x + 1, pts[3].y, shade((gx + gy) % 2 ? floorA : floorB, 0.12));
                line(ctx, pts[3].x + 1, pts[3].y + 0.5, pts[2].x, pts[2].y - 0.5, shade((gx + gy) % 2 ? floorA : floorB, -0.35));
                const c = corner(gx + 0.5, gy + 0.5);
                if ((gx + gy) % 2 === 0) { px(ctx, c.x, c.y - 1, shade(inlay, -0.55)); px(ctx, c.x - 2, c.y, shade(inlay, -0.55)); px(ctx, c.x + 2, c.y, shade(inlay, -0.55)); px(ctx, c.x, c.y + 1, shade(inlay, -0.55)); }
            }
        }
        // Inlaid border.
        for (const [a, b] of [[corner(1, 1), corner(GRID - 1, 1)], [corner(GRID - 1, 1), corner(GRID - 1, GRID - 1)], [corner(GRID - 1, GRID - 1), corner(1, GRID - 1)], [corner(1, GRID - 1), corner(1, 1)]])
        {
            line(ctx, a.x, a.y, b.x, b.y, shade(inlay, -0.35));
        }
        // Neon strip at the base of the walls.
        line(ctx, corner(0, 0).x, corner(0, 0).y - 1, corner(GRID, 0).x, corner(GRID, 0).y - 1, '#78f2eb');
        line(ctx, corner(0, 0).x, corner(0, 0).y - 1, corner(0, GRID).x, corner(0, GRID).y - 1, '#78f2eb');
        // Floor edge.
        line(ctx, corner(GRID, 0).x, corner(GRID, 0).y, corner(GRID, GRID).x, corner(GRID, GRID).y, '#3a2a24');
        line(ctx, corner(0, GRID).x, corner(0, GRID).y, corner(GRID, GRID).x, corner(GRID, GRID).y, '#3a2a24');
    });
}

export function makeRouletteBackground (scene: Scene): void
{
    makeTexture(scene, 'roulette-bg', 640, 360, (ctx) => {
        vgradient(ctx, 0, 0, 640, 270, '#1a0d24', '#2c1838', 12);
        for (let x = 0; x < 640; x += 16) for (let y = 0; y < 270; y += 16) if ((x + y) % 32 === 0) { px(ctx, x + 8, y + 8, '#4a2a60'); px(ctx, x + 7, y + 9, '#3a1f4a'); }
        // Curtains.
        for (const side of [0, 1])
        {
            for (let i = 0; i < 6; i++)
            {
                const x = side ? 640 - 14 - i * 12 : i * 12;
                rect(ctx, x, 0, 12, 270 - i * 6, i % 2 ? '#5a1520' : '#7a1f2b');
                rect(ctx, x + 2, 0, 2, 270 - i * 6, '#a8424f');
            }
        }
        rect(ctx, 0, 0, 640, 14, '#a87850'); rect(ctx, 0, 14, 640, 4, '#59362e');
        // Floor with gold diamonds.
        rect(ctx, 0, 270, 640, 90, '#140a18');
        for (let x = -16; x < 660; x += 32) for (let y = 270; y < 360; y += 16) poly(ctx, [{ x: x + 16, y }, { x: x + 32, y: y + 8 }, { x: x + 16, y: y + 16 }, { x, y: y + 8 }], ((x + y) / 16) % 2 ? '#1f1026' : '#26132e');
        rect(ctx, 0, 268, 640, 3, '#a87850');
        // Croupier table.
        ellipse(ctx, 320, 300, 180, 26, '#3b2218'); ellipse(ctx, 320, 296, 176, 24, '#0f5c3c'); ellipse(ctx, 320, 296, 168, 20, '#13704a');
        line(ctx, 160, 296, 480, 296, '#ffd38a');
        // Side lamps.
        for (const x of [120, 520]) { rect(ctx, x - 1, 30, 2, 40, '#a87850'); ellipse(ctx, x, 74, 8, 6, '#ffd38a'); ellipse(ctx, x, 73, 5, 3, '#fff1c4'); }
    });
}
