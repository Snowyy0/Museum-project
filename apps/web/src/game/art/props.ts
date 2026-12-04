import type { Scene } from 'phaser';
import { WINGS } from '@musea/shared';
import { makeTexture, rect, px, dot, poly, polyline, ellipse, line, shade, bevel, outline, seeded, type Pt, type Ctx } from './canvas';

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
        rect(c, 4.75, 2, 0.5, 7, '#2b2420'); rect(c, 2, 5.25, 6, 0.5, '#2b2420'); dot(c, 3, 3, '#ffffff');
        outline(c, 0, 0, 10, 46);
    });
}

function plants (scene: Scene): void
{
    makeTexture(scene, 'plant', 18, 24, (c) => {
        rect(c, 4, 16, 10, 8, '#8a5a3a'); rect(c, 3, 16, 12, 2, '#a87850'); rect(c, 5, 22, 8, 2, '#6b4422');
        const leaves: Array<[number, number, number, number]> = [[8, 2, 2, 14], [3, 6, 5, 3], [10, 4, 6, 3], [1, 10, 6, 3], [11, 9, 6, 3], [5, 3, 3, 3], [12, 13, 4, 2], [2, 13, 5, 2]];
        leaves.forEach(([x, y, w, h], i) => rect(c, x, y, w, h, i % 2 ? '#3f8f4a' : '#2f6e3a'));
        px(c, 9, 1, '#6cc070'); px(c, 4, 6, '#6cc070'); px(c, 15, 4, '#6cc070');
        for (const [x, y] of [[8.5, 4], [4, 7], [12, 5], [2.5, 11], [13, 10]]) dot(c, x, y, '#9be0a0');
        line(c, 9, 3, 9, 15, '#255a2e');
        rect(c, 4, 18, 10, 0.5, '#c08a5a');
        bevel(c, 0, 0, 18, 24); outline(c, 0, 0, 18, 24);
    });
    makeTexture(scene, 'bench', 46, 18, (c) => {
        rect(c, 0, 0, 46, 4, '#7a1f2b'); rect(c, 0, 4, 46, 2, '#5a1520'); rect(c, 1, 6, 44, 5, '#7a1f2b'); rect(c, 1, 6, 44, 1, '#a8424f');
        rect(c, 0, 11, 46, 2, '#a87850'); rect(c, 2, 13, 3, 5, '#3a2a20'); rect(c, 41, 13, 3, 5, '#3a2a20');
        for (let x = 4; x < 44; x += 6) { dot(c, x, 2, '#c8606c'); dot(c, x + 3, 8, '#c8606c'); }
        line(c, 0, 11, 46, 11, '#d8a868');
        outline(c, 0, 0, 46, 18);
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
        // Wood grain on both faces, and a brass trim along the top edge.
        const rnd = seeded(7);
        for (let k = 0; k < 26; k++)
        {
            const t = rnd();
            const yy = P + G + 22 + rnd() * (P - 4);
            const left = rnd() < 0.5;
            const xx = left ? 7 + t * 32 : 41 + t * 32;
            const slope = left ? 0.5 : -0.5;
            line(ctx, xx, yy + (left ? t * 16 : (1 - t) * 16) - P, xx + 3, yy + (left ? t * 16 : (1 - t) * 16) - P + slope * 3, left ? '#5e3822' : '#42271a');
        }
        line(ctx, base.L.x, base.L.y - P, base.B.x, base.B.y - P, '#d8a868');
        line(ctx, base.B.x, base.B.y - P, base.R.x, base.R.y - P, '#b88850');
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
        // Wooden frame, two buttoned velvet cushions, brass edge.
        const frame = { T: { x: 40, y: 22 }, R: { x: 58, y: 31 }, B: { x: 20, y: 42 }, L: { x: 2, y: 33 } };
        isoPrism(ctx, frame, 6, '#6b4128', '#59362e', '#3b2218');
        const seat = { T: { x: 40, y: 18 }, R: { x: 56, y: 26 }, B: { x: 21, y: 37.5 }, L: { x: 4.5, y: 29.5 } };
        isoPrism(ctx, seat, 4, '#8e2a36', '#6a1d27', '#4a121b');
        line(ctx, 30.5, 22.8, 13, 31.5 - 2, '#5a1520');
        for (const [x, y] of [[43, 18.5], [31, 24.5], [22, 29], [13, 33]]) { dot(ctx, x, y - 4, '#d8a868'); dot(ctx, x + 6, y - 1, '#d8a868'); }
        line(ctx, seat.L.x, seat.L.y - 4, seat.T.x, seat.T.y - 4, '#c8606c');
        line(ctx, frame.L.x, frame.L.y - 6, frame.B.x, frame.B.y - 6, '#d8a868');
        rect(ctx, 4, 33, 2, 5, '#2b1a14'); rect(ctx, 19, 40, 2, 4, '#2b1a14'); rect(ctx, 54, 30, 2, 5, '#2b1a14');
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
        for (let y = 5.5; y < 14; y += 1) dot(c, 3.5, y, '#0f3a3d');
        bevel(c, 0, 0, 22, 40); outline(c, 0, 0, 22, 40);
    });
    makeTexture(scene, 'projector', 22, 10, (c) => {
        ellipse(c, 11, 5, 10, 4, '#3a2a24'); ellipse(c, 11, 4, 8, 3, '#a87850'); ellipse(c, 11, 4, 5, 2, '#78f2eb'); ellipse(c, 11, 4, 2, 1, '#e8fffd');
    });
}

function casino (scene: Scene): void
{
    makeTexture(scene, 'token', 12, 8, (c) => {
        ellipse(c, 6, 4, 5, 3, '#ffd38a'); ellipse(c, 6, 4, 3, 2, '#a87850'); rect(c, 5, 3, 2, 1, '#fff1c4');
        for (const a of [0, 1.6, 3.2, 4.8]) dot(c, 6 + Math.cos(a) * 4, 4 + Math.sin(a) * 2.5, '#fff1c4');
        outline(c, 0, 0, 12, 8, '#3a2410');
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

function luminance (color: string): number
{
    const v = parseInt(color.slice(1), 16);
    const ch = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((c) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** Dark or ivory label, whichever contrasts more with the slice (at least 4.5:1 for these palettes). */
export function bestText (fill: string): string
{
    const l = luminance(fill);
    const dark = (l + 0.05) / (luminance('#121016') + 0.05);
    const light = (luminance('#fff1d5') + 0.05) / (l + 0.05);
    return dark >= light ? '#121016' : '#fff1d5';
}

// ---- A real single-zero roulette wheel, seen from above.
export const BOWL_R = 124;
export const ROTOR_R = 100;
export const TRACK_R = 108;   // where the ball runs before it falls
export const DEFLECT_R = 96;  // the brass diamonds that kick the ball
export const POCKET_R = 67;   // where the ball rests in its pocket

/** Bowl: wooden rim, polished ball track and the eight brass deflectors. Does not rotate. */
function wheelBowl (scene: Scene): void
{
    const S = BOWL_R * 2 + 4;
    const c = S / 2;
    makeTexture(scene, 'wheel-bowl', S, S, (ctx) => {
        ellipse(ctx, c, c + 3, BOWL_R + 1, BOWL_R + 1, 'rgba(0,0,0,0.45)');
        ellipse(ctx, c, c, BOWL_R, BOWL_R, '#3b2218');
        ellipse(ctx, c, c, BOWL_R - 2, BOWL_R - 2, '#6b4128');
        const rnd = seeded(37);
        for (let k = 0; k < 140; k++)
        {
            const a = rnd() * Math.PI * 2; const r = BOWL_R - 3 - rnd() * 7;
            line(ctx, c + Math.cos(a) * r, c + Math.sin(a) * r, c + Math.cos(a + 0.05) * r, c + Math.sin(a + 0.05) * r, rnd() < 0.5 ? '#7d4c30' : '#58331f');
        }
        ellipse(ctx, c, c, BOWL_R - 11, BOWL_R - 11, '#a87850');
        // Polished ball track: a dark ring with a soft highlight on its upper left.
        ellipse(ctx, c, c, BOWL_R - 12, BOWL_R - 12, '#2a1a12');
        ctx.save();
        const g = ctx.createRadialGradient(c - 30, c - 30, 20, c, c, BOWL_R - 12);
        g.addColorStop(0, 'rgba(255,240,210,0)');
        g.addColorStop(0.78, 'rgba(255,240,210,0)');
        g.addColorStop(0.9, 'rgba(255,240,210,0.16)');
        g.addColorStop(1, 'rgba(255,240,210,0.02)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(c, c, BOWL_R - 12, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ellipse(ctx, c, c, ROTOR_R + 1.5, ROTOR_R + 1.5, '#1a100b');
        for (let i = 0; i < 8; i++)
        {
            const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
            const x = c + Math.cos(a) * DEFLECT_R * 1.08; const y = c + Math.sin(a) * DEFLECT_R * 1.08;
            const vertical = i % 2 === 0;
            const w = vertical ? 2 : 3.5; const h = vertical ? 3.5 : 2;
            poly(ctx, [{ x, y: y - h }, { x: x + w, y }, { x, y: y + h }, { x: x - w, y }], '#d8b070');
            dot(ctx, x - 0.5, y - h / 2, '#fff1c4');
        }
    });
}

/** Rotor: 37 pockets in real order, radial numbers, brass frets, cone and turret. Rotates. */
function wheelRotor (scene: Scene): void
{
    const S = ROTOR_R * 2;
    const c = S / 2;
    const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
    const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
    const step = (Math.PI * 2) / ORDER.length;
    makeTexture(scene, 'wheel-rotor', S, S, (ctx) => {
        ellipse(ctx, c, c, ROTOR_R, ROTOR_R, '#a87850');
        ORDER.forEach((n, i) => {
            const a0 = -Math.PI / 2 + (i - 0.5) * step;
            const a1 = a0 + step;
            const base = n === 0 ? '#1f7a46' : RED.has(n) ? '#b3243a' : '#1a1a1f';
            // Number ring.
            ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, ROTOR_R - 2, a0, a1); ctx.closePath(); ctx.fillStyle = base; ctx.fill();
            // Pocket ring, a little deeper in colour.
            ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, 77, a0, a1); ctx.closePath(); ctx.fillStyle = shade(base, -0.28); ctx.fill();
            ctx.save();
            ctx.translate(c, c);
            ctx.rotate(i * step);
            ctx.fillStyle = '#fff7ea';
            ctx.font = '6px "Press Start 2P"';
            ctx.textAlign = 'center';
            ctx.fillText(String(n), 0, -ROTOR_R + 10);
            ctx.restore();
        });
        // Brass frets between pockets and the rings that hold them.
        ORDER.forEach((_n, i) => {
            const a = -Math.PI / 2 + (i - 0.5) * step;
            line(ctx, c + Math.cos(a) * 58, c + Math.sin(a) * 58, c + Math.cos(a) * (ROTOR_R - 2), c + Math.sin(a) * (ROTOR_R - 2), '#e0b878');
        });
        ctx.lineWidth = 0.8;
        for (const r of [ROTOR_R - 1.5, 77, 58]) { ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.strokeStyle = '#e0b878'; ctx.stroke(); }
        // Cone: polished wood with eight brass spokes.
        ellipse(ctx, c, c, 57, 57, '#6b4128');
        const cone = ctx.createRadialGradient(c - 14, c - 14, 4, c, c, 57);
        cone.addColorStop(0, 'rgba(255,220,170,0.35)'); cone.addColorStop(1, 'rgba(0,0,0,0.25)');
        ctx.fillStyle = cone; ctx.beginPath(); ctx.arc(c, c, 57, 0, Math.PI * 2); ctx.fill();
        for (let k = 0; k < 8; k++)
        {
            const a = (k / 8) * Math.PI * 2;
            line(ctx, c + Math.cos(a) * 16, c + Math.sin(a) * 16, c + Math.cos(a) * 55, c + Math.sin(a) * 55, '#d8b070');
        }
        // Turret with its cross handle and four knobs.
        ellipse(ctx, c, c, 15, 15, '#a87850'); ellipse(ctx, c, c, 12, 12, '#d8b070');
        for (let k = 0; k < 4; k++)
        {
            const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
            const x = c + Math.cos(a) * 24; const y = c + Math.sin(a) * 24;
            ctx.strokeStyle = '#d8b070'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(x, y); ctx.stroke();
            ellipse(ctx, x, y, 3.5, 3.5, '#f0d090'); dot(ctx, x - 1, y - 1, '#ffffff');
        }
        ellipse(ctx, c, c, 5, 5, '#f0d090'); dot(ctx, c - 1.5, c - 1.5, '#ffffff');
    });
    makeTexture(scene, 'ball', 6, 6, (ctx) => {
        ellipse(ctx, 3, 3, 2.6, 2.6, '#d8d4cc'); ellipse(ctx, 2.6, 2.6, 2, 2, '#fbf8f2'); dot(ctx, 2, 1.5, '#ffffff'); dot(ctx, 2.5, 1.5, '#ffffff');
        outline(ctx, 0, 0, 6, 6, '#3a3430');
    });
}

/** Small turning wheel for the lobby alcove. */
function wheel (scene: Scene): void
{
    wheelBowl(scene);
    wheelRotor(scene);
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

/** Vignette: darker edges give the room depth and pull the eye to the centre. */
function vignette (scene: Scene): void
{
    makeTexture(scene, 'vignette', 320, 180, (ctx) => {
        const g = ctx.createRadialGradient(160, 90, 60, 160, 90, 190);
        g.addColorStop(0, 'rgba(10,6,8,0)');
        g.addColorStop(0.65, 'rgba(10,6,8,0.18)');
        g.addColorStop(1, 'rgba(10,6,8,0.6)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 320, 180);
    });
}

export const PROP_STEPS: Array<(scene: Scene) => void> = [glow, particles, keycap, lamps, plants, cases, isoBench, terminal, casino, wheel, emblems, vignette];
