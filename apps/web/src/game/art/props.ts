import type { Scene } from 'phaser';
import { WINGS } from '@musea/shared';
import { makeTexture, rect, px, poly, polyline, ellipse, line, shade, toCss, type Pt, type Ctx } from './canvas';

export const CASE = { W: 80, P: 14, G: 38, H: 92 };

function glow (scene: Scene): void
{
    makeTexture(scene, 'glow', 64, 64, (ctx) => {
        const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, 'rgba(255,255,255,0.9)');
        g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 64);
    });
}

function particles (scene: Scene): void
{
    makeTexture(scene, 'sparkle', 5, 5, (c) => { rect(c, 2, 0, 1, 5, '#fff'); rect(c, 0, 2, 5, 1, '#fff'); px(c, 2, 2, '#fff'); });
    makeTexture(scene, 'dust', 2, 2, (c) => rect(c, 0, 0, 2, 2, '#fff'));
    makeTexture(scene, 'confetti', 2, 4, (c) => rect(c, 0, 0, 2, 4, '#fff'));
    makeTexture(scene, 'steam', 4, 4, (c) => { rect(c, 1, 0, 2, 4, '#fff'); rect(c, 0, 1, 4, 2, '#fff'); });
}

function keycap (scene: Scene): void
{
    makeTexture(scene, 'keycap', 13, 13, (c) => {
        rect(c, 1, 0, 11, 13, '#fff1d5'); rect(c, 0, 1, 13, 11, '#fff1d5');
        rect(c, 1, 1, 11, 10, '#121016'); rect(c, 1, 11, 11, 1, '#5a4a3a');
    });
    makeTexture(scene, 'arrow', 7, 5, (c) => { rect(c, 0, 0, 7, 1, '#78f2eb'); rect(c, 1, 1, 5, 1, '#78f2eb'); rect(c, 2, 2, 3, 1, '#78f2eb'); px(c, 3, 3, '#78f2eb'); });
}

function lamps (scene: Scene): void
{
    makeTexture(scene, 'sconce', 8, 12, (c) => {
        rect(c, 3, 8, 2, 4, '#a87850'); rect(c, 1, 7, 6, 1, '#a87850');
        rect(c, 1, 1, 6, 6, '#ffd38a'); rect(c, 2, 2, 4, 4, '#fff1c4'); rect(c, 1, 0, 6, 1, '#6b4a2e'); rect(c, 0, 1, 1, 6, '#6b4a2e'); rect(c, 7, 1, 1, 6, '#6b4a2e');
    });
    makeTexture(scene, 'lamppost', 10, 46, (c) => {
        rect(c, 4, 10, 2, 32, '#2b2420'); rect(c, 3, 10, 1, 32, '#4a3f36');
        rect(c, 1, 42, 8, 4, '#2b2420'); rect(c, 2, 41, 6, 1, '#a87850');
        rect(c, 1, 1, 8, 9, '#2b2420'); rect(c, 2, 2, 6, 7, '#ffd38a'); rect(c, 3, 3, 4, 5, '#fff1c4'); rect(c, 4, 0, 2, 1, '#2b2420');
    });
}

function plants (scene: Scene): void
{
    makeTexture(scene, 'plant', 18, 24, (c) => {
        rect(c, 4, 16, 10, 8, '#8a5a3a'); rect(c, 3, 16, 12, 2, '#a87850'); rect(c, 5, 22, 8, 2, '#6b4422');
        const leaves: Array<[number, number, number, number]> = [[8, 2, 2, 14], [3, 6, 5, 3], [10, 4, 6, 3], [1, 10, 6, 3], [11, 9, 6, 3], [5, 3, 3, 3], [12, 13, 4, 2], [2, 13, 5, 2]];
        leaves.forEach(([x, y, w, h], i) => rect(c, x, y, w, h, i % 2 ? '#3f8f4a' : '#2f6e3a'));
        px(c, 9, 1, '#6cc070'); px(c, 4, 6, '#6cc070'); px(c, 15, 4, '#6cc070');
    });
    makeTexture(scene, 'bench', 46, 18, (c) => {
        rect(c, 0, 0, 46, 4, '#7a1f2b'); rect(c, 0, 4, 46, 2, '#5a1520'); rect(c, 1, 6, 44, 5, '#7a1f2b'); rect(c, 1, 6, 44, 1, '#a8424f');
        rect(c, 0, 11, 46, 2, '#a87850'); rect(c, 2, 13, 3, 5, '#3a2a20'); rect(c, 41, 13, 3, 5, '#3a2a20');
    });
}

function isoPrism (ctx: Ctx, base: { T: Pt; R: Pt; B: Pt; L: Pt }, h: number, top: string, left: string, right: string): void
{
    const up = (p: Pt): Pt => ({ x: p.x, y: p.y - h });
    poly(ctx, [base.L, base.B, up(base.B), up(base.L)], left);
    poly(ctx, [base.B, base.R, up(base.R), up(base.B)], right);
    poly(ctx, [up(base.T), up(base.R), up(base.B), up(base.L)], top);
}

/** Display case for a 2×2 tile footprint, split in back (pedestal and rear glass) and front (front glass). */
function cases (scene: Scene): void
{
    const { W, P, G, H } = CASE;
    const base = { T: { x: 40, y: P + G + 3 }, R: { x: 74, y: P + G + 20 }, B: { x: 40, y: P + G + 37 }, L: { x: 6, y: P + G + 20 } };
    const g = { T: { x: 40, y: G + 6 }, R: { x: 68, y: G + 20 }, B: { x: 40, y: G + 34 }, L: { x: 12, y: G + 20 } };
    const up = (p: Pt): Pt => ({ x: p.x, y: p.y - G });
    makeTexture(scene, 'case-back', W, H, (ctx) => {
        isoPrism(ctx, base, P, '#8a5a3a', '#6b4128', '#4e2e1c');
        polyline(ctx, [{ x: 40, y: G + 3 }, { x: 74, y: G + 20 }, { x: 40, y: G + 37 }, { x: 6, y: G + 20 }], '#c99a5a');
        poly(ctx, [{ x: 16, y: P + G + 24 }, { x: 32, y: P + G + 32 }, { x: 32, y: P + G + 38 }, { x: 16, y: P + G + 30 }], '#c9a35a');
        polyline(ctx, [{ x: 16, y: P + G + 24 }, { x: 32, y: P + G + 32 }, { x: 32, y: P + G + 38 }, { x: 16, y: P + G + 30 }], '#7a5a2a');
        poly(ctx, [g.L, g.T, up(g.T), up(g.L)], 'rgba(150,220,255,0.10)');
        poly(ctx, [g.T, g.R, up(g.R), up(g.T)], 'rgba(150,220,255,0.14)');
        poly(ctx, [g.T, g.R, g.B, g.L], 'rgba(20,10,20,0.35)');
        line(ctx, g.T.x, g.T.y, g.T.x, g.T.y - G, 'rgba(210,245,255,0.45)');
    });
    makeTexture(scene, 'case-front', W, H, (ctx) => {
        poly(ctx, [g.L, g.B, up(g.B), up(g.L)], 'rgba(160,230,255,0.13)');
        poly(ctx, [g.B, g.R, up(g.R), up(g.B)], 'rgba(160,230,255,0.18)');
        poly(ctx, [up(g.T), up(g.R), up(g.B), up(g.L)], 'rgba(200,245,255,0.20)');
        polyline(ctx, [up(g.T), up(g.R), up(g.B), up(g.L)], 'rgba(230,250,255,0.75)');
        line(ctx, g.L.x, g.L.y, g.L.x, g.L.y - G, 'rgba(230,250,255,0.7)');
        line(ctx, g.R.x, g.R.y, g.R.x, g.R.y - G, 'rgba(230,250,255,0.7)');
        line(ctx, g.B.x, g.B.y, g.B.x, g.B.y - G, 'rgba(255,255,255,0.85)');
        line(ctx, g.L.x, g.L.y, g.B.x, g.B.y, 'rgba(230,250,255,0.6)');
        line(ctx, g.B.x, g.B.y, g.R.x, g.R.y, 'rgba(230,250,255,0.6)');
    });
    makeTexture(scene, 'case-glint', W, H, (ctx) => {
        for (let i = 0; i < 2; i++)
        {
            const x0 = 18 + i * 7;
            const y0 = G + 24 + (x0 - 12) / 2;
            poly(ctx, [{ x: x0, y: y0 - 4 }, { x: x0 + 3, y: y0 - 2 }, { x: x0 + 3, y: y0 - 26 }, { x: x0, y: y0 - 28 }], 'rgba(255,255,255,0.55)');
        }
        const x1 = 52;
        const y1 = G + 34 - (x1 - 40) / 2;
        poly(ctx, [{ x: x1, y: y1 }, { x: x1 + 4, y: y1 - 2 }, { x: x1 + 4, y: y1 - 30 }, { x: x1, y: y1 - 28 }], 'rgba(255,255,255,0.4)');
    });
}

function isoBench (scene: Scene): void
{
    // 1×2 footprint bench for the wing rooms.
    makeTexture(scene, 'iso-bench', 60, 44, (ctx) => {
        const h = 10;
        const base = { T: { x: 40, y: 14 + 6 }, R: { x: 58, y: 14 + 15 }, B: { x: 20, y: 14 + 34 - 4 }, L: { x: 2, y: 14 + 21 } };
        isoPrism(ctx, base, h, '#7a1f2b', '#5a1520', '#3f0f17');
        line(ctx, base.T.x, base.T.y - h, base.L.x, base.L.y - h, '#a87850');
    });
}

function terminal (scene: Scene): void
{
    makeTexture(scene, 'terminal', 22, 40, (c) => {
        rect(c, 3, 18, 16, 22, '#3a2a24'); rect(c, 3, 18, 16, 2, '#59362e'); rect(c, 5, 22, 12, 2, '#a87850');
        rect(c, 1, 2, 20, 16, '#2b2028'); rect(c, 0, 3, 22, 14, '#2b2028');
        rect(c, 3, 4, 16, 11, '#0a2a2c');
        for (let y = 5; y < 14; y += 2) rect(c, 4, y, 6 + ((y * 7) % 8), 1, '#78f2eb');
        rect(c, 2, 18, 18, 2, '#a87850');
        for (let x = 4; x < 18; x += 3) { rect(c, x, 26, 2, 1, '#ffd38a'); rect(c, x, 29, 2, 1, '#d9c7a6'); }
    });
    makeTexture(scene, 'projector', 22, 10, (c) => {
        ellipse(c, 11, 5, 10, 4, '#3a2a24'); ellipse(c, 11, 4, 8, 3, '#a87850'); ellipse(c, 11, 4, 5, 2, '#78f2eb'); ellipse(c, 11, 4, 2, 1, '#e8fffd');
    });
}

/** Late-2000s beige CRT PC on a wooden desk for the 2006–2015 wing. */
function retroPc (scene: Scene): void
{
    makeTexture(scene, 'retro-pc', 36, 44, (c) => {
        // Desk shadow
        ellipse(c, 18, 40, 15, 4, 'rgba(10,6,12,0.45)');
        // Wooden desk legs & top
        rect(c, 5, 27, 3, 13, '#4e2e1c'); rect(c, 28, 27, 3, 13, '#4e2e1c');
        rect(c, 8, 31, 20, 2, '#3a2013');
        rect(c, 3, 24, 30, 4, '#8a5a3a'); rect(c, 3, 24, 30, 1, '#b88255');
        rect(c, 3, 27, 30, 1, '#59362e');

        // Beige desktop tower (right side on desk/underneath)
        rect(c, 24, 15, 7, 9, '#cfc6b2'); rect(c, 24, 15, 7, 1, '#ebe4d5');
        rect(c, 30, 15, 1, 9, '#8b816e');
        rect(c, 25, 17, 4, 1, '#5c5548'); // CD drive
        rect(c, 25, 19, 3, 1, '#5c5548'); // floppy slot
        px(c, 28, 22, '#5dff9d'); // power LED

        // Beige CRT monitor stand & chunky casing
        rect(c, 11, 21, 8, 3, '#b9ae97'); rect(c, 9, 23, 12, 1, '#8b816e');
        rect(c, 5, 5, 20, 16, '#dfd6c3'); rect(c, 6, 4, 18, 1, '#ebe4d5');
        rect(c, 24, 5, 1, 16, '#8b816e'); rect(c, 5, 20, 20, 1, '#8b816e');

        // Recessed CRT screen showing classic blue desktop + window
        rect(c, 7, 7, 15, 11, '#26303d');
        rect(c, 8, 8, 13, 9, '#3a6ea5');
        rect(c, 9, 9, 10, 2, '#0a246a'); // Win98/XP blue title bar
        rect(c, 9, 11, 10, 4, '#d4d0c8'); // grey window body
        rect(c, 8, 16, 13, 1, '#c0c0c0'); // taskbar
        px(c, 9, 16, '#2e8b57'); // Start button
        px(c, 21, 19, '#5dff9d'); // monitor power LED

        // Beige keyboard & mouse on desk
        rect(c, 7, 25, 14, 2, '#dfd6c3'); rect(c, 8, 25, 12, 1, '#b9ae97');
        rect(c, 23, 25, 3, 2, '#dfd6c3');
    });
}

function casino (scene: Scene): void
{
    makeTexture(scene, 'token', 12, 8, (c) => {
        ellipse(c, 6, 4, 5, 3, '#ffd38a'); ellipse(c, 6, 4, 3, 2, '#a87850'); rect(c, 5, 3, 2, 1, '#fff1c4');
    });
    makeTexture(scene, 'bulb', 4, 4, (c) => { rect(c, 1, 0, 2, 4, '#fff'); rect(c, 0, 1, 4, 2, '#fff'); });
    makeTexture(scene, 'pointer', 16, 18, (c) => {
        for (let y = 0; y < 14; y++) { const w = Math.round(8 - y * 0.55); rect(c, 8 - w, y, w * 2, 1, y < 2 ? '#fff1d5' : '#ffd38a'); }
        rect(c, 6, 1, 2, 6, '#fff'); ellipse(c, 8, 4, 3, 3, '#b48cff'); px(c, 7, 3, '#fff');
    });
    makeTexture(scene, 'card-back', 44, 60, (c) => {
        rect(c, 0, 0, 44, 60, '#fff1d5'); rect(c, 2, 2, 40, 56, '#3a1f4a'); rect(c, 4, 4, 36, 52, '#4a2a60');
        for (let y = 6; y < 54; y += 6) for (let x = 6 + ((y / 6) % 2) * 3; x < 38; x += 6) px(c, x, y, '#7a52a0');
        rect(c, 16, 18, 12, 2, '#ffd38a'); rect(c, 18, 20, 8, 2, '#ffd38a'); rect(c, 20, 22, 4, 6, '#ffd38a');
        rect(c, 18, 28, 8, 2, '#ffd38a'); rect(c, 16, 30, 12, 2, '#ffd38a'); rect(c, 15, 16, 14, 1, '#a87850'); rect(c, 15, 33, 14, 1, '#a87850');
    });
}

/** The Roulette du Temps wheel: each wing twice, labelled with its first year. Needs the pixel font loaded. */
function wheel (scene: Scene): void
{
    const S = 232;
    const R = 112;
    makeTexture(scene, 'wheel', S, S, (ctx) => {
        const cx = S / 2;
        const cy = S / 2;
        ellipse(ctx, cx, cy, R + 4, R + 4, '#a87850');
        ellipse(ctx, cx, cy, R + 2, R + 2, '#3a1f12');
        for (let i = 0; i < 8; i++)
        {
            const wing = WINGS[i % 4];
            const a0 = ((i * 45 - 22.5 - 90) * Math.PI) / 180;
            const a1 = ((i * 45 + 22.5 - 90) * Math.PI) / 180;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, R, a0, a1);
            ctx.closePath();
            ctx.fillStyle = i < 4 ? toCss(wing.accent) : shade(toCss(wing.accent), -0.35);
            ctx.fill();
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate((i * 45 * Math.PI) / 180);
            ctx.fillStyle = '#121016';
            ctx.font = '8px "Press Start 2P"';
            ctx.textAlign = 'center';
            ctx.fillText(String(wing.from), 0, -R + 22);
            ctx.fillText(String(wing.to), 0, -R + 34);
            ctx.restore();
            line(ctx, cx, cy, cx + Math.cos(a0) * R, cy + Math.sin(a0) * R, '#ffd38a');
        }
        ellipse(ctx, cx, cy, 22, 22, '#a87850');
        ellipse(ctx, cx, cy, 18, 18, '#3a1f4a');
        rect(ctx, cx - 6, cy - 9, 12, 2, '#ffd38a'); rect(ctx, cx - 4, cy - 7, 8, 2, '#ffd38a'); rect(ctx, cx - 2, cy - 5, 4, 6, '#ffd38a');
        rect(ctx, cx - 4, cy + 1, 8, 2, '#ffd38a'); rect(ctx, cx - 6, cy + 3, 12, 2, '#ffd38a');
    });
}

/** Wing door emblems, used on lobby doors and wall signs. */
function emblems (scene: Scene): void
{
    const draw: Array<(c: Ctx) => void> = [
        (c) => { rect(c, 2, 3, 12, 8, '#3a3a4a'); rect(c, 3, 4, 10, 6, '#78c8ff'); rect(c, 0, 11, 16, 2, '#9aa9b8'); px(c, 6, 6, '#fff'); },
        (c) => { rect(c, 1, 4, 14, 7, '#1d3f8f'); for (let x = 1; x < 15; x += 4) rect(c, x, 4, 1, 7, '#8fb7ff'); rect(c, 7, 11, 2, 4, '#9aa9b8'); ellipse(c, 13, 1, 1, 1, '#ffd38a'); },
        (c) => { rect(c, 7, 1, 2, 2, '#e8e4da'); rect(c, 6, 3, 4, 8, '#e8e4da'); rect(c, 7, 5, 2, 2, '#78c8ff'); rect(c, 4, 9, 2, 3, '#b48cff'); rect(c, 10, 9, 2, 3, '#b48cff'); rect(c, 7, 11, 2, 3, '#ff8a3d'); },
        (c) => { ellipse(c, 8, 8, 4, 4, '#f0c060'); rect(c, 0, 8, 16, 1, '#ffe7a8'); px(c, 1, 7, '#ffe7a8'); px(c, 14, 9, '#ffe7a8'); px(c, 6, 6, '#fff1c4'); }
    ];
    draw.forEach((d, i) => makeTexture(scene, `emblem-${WINGS[i].id}`, 16, 16, d));
}

export const PROP_STEPS: Array<(scene: Scene) => void> = [glow, particles, keycap, lamps, plants, cases, isoBench, terminal, retroPc, casino, wheel, emblems];
