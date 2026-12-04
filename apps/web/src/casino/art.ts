import type { Scene, Textures } from 'phaser';
import { DENSITY as D } from '../game/density';

// The casino's art: original pixel art generated at boot, drawn at DENSITY device pixels per scene
// unit so the 37 pockets, the frets and the croupier keep their fine detail on the 2× stage.
// Callers work in scene units (half units for fine detail); the helpers rasterize whole device pixels.

export type Ctx = CanvasRenderingContext2D;
export interface Pt { x: number; y: number }

function makeTexture (scene: Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void): void
{
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const tex = scene.textures.createCanvas(key, Math.round(w * D), Math.round(h * D));
    if (!tex) throw new Error(`texture ${key}`);
    const ctx = tex.getContext();
    ctx.imageSmoothingEnabled = false;
    // Native canvas calls (arc, gradients, text) work in scene units; the helpers below draw in device pixels.
    ctx.setTransform(D, 0, 0, D, 0, 0);
    draw(ctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    tex.refresh();
    // The source holds D device pixels per scene unit: the renderer divides quad sizes by the
    // resolution, and the trim reports the frame's size in scene units for origins, flips and hits.
    tex.source[0].resolution = D;
    unitFrame(tex.get('__BASE'));
}

function unitFrame (frame: Textures.Frame): void
{
    const w = frame.cutWidth / D;
    const h = frame.cutHeight / D;
    frame.setTrim(w, h, 0, 0, w, h);
}

/** Add a frame given in scene units to a 2×-density texture. */
function addFrame (scene: Scene, key: string, name: string, x: number, y: number, w: number, h: number): void
{
    const tex = scene.textures.get(key);
    const frame = tex.add(name, 0, Math.round(x * D), Math.round(y * D), Math.round(w * D), Math.round(h * D));
    if (frame) unitFrame(frame);
}

/** Run a drawing step in device pixels (identity transform). */
function device<T> (ctx: Ctx, fn: () => T): T
{
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    try { return fn(); }
    finally { ctx.restore(); }
}

function rect (ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void
{
    if (w <= 0 || h <= 0) return;
    const x0 = Math.round(x * D);
    const y0 = Math.round(y * D);
    const x1 = Math.round((x + w) * D);
    const y1 = Math.round((y + h) * D);
    device(ctx, () => { ctx.fillStyle = color; ctx.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)); });
}

/** One device pixel: half a scene unit. For fine detail (eyes, highlights, stitching). */
function dot (ctx: Ctx, x: number, y: number, color: string): void
{
    device(ctx, () => { ctx.fillStyle = color; ctx.fillRect(Math.round(x * D), Math.round(y * D), 1, 1); });
}

function px (ctx: Ctx, x: number, y: number, color: string): void
{
    rect(ctx, x, y, 1, 1, color);
}

/** Scanline fill of a convex polygon with whole pixels. */
function poly (ctx: Ctx, input: Pt[], color: string): void
{
    const pts = input.map((p) => ({ x: p.x * D, y: p.y * D }));
    const ys = pts.map((p) => p.y);
    const minY = Math.floor(Math.min(...ys));
    const maxY = Math.ceil(Math.max(...ys));
    device(ctx, () => {
        ctx.fillStyle = color;
        for (let y = minY; y < maxY; y++)
        {
            const sy = y + 0.5;
            let x0 = Infinity;
            let x1 = -Infinity;
            for (let i = 0; i < pts.length; i++)
            {
                const a = pts[i];
                const b = pts[(i + 1) % pts.length];
                if ((sy >= a.y && sy < b.y) || (sy >= b.y && sy < a.y))
                {
                    const x = a.x + ((sy - a.y) / (b.y - a.y)) * (b.x - a.x);
                    x0 = Math.min(x0, x);
                    x1 = Math.max(x1, x);
                }
            }
            if (x1 > x0) ctx.fillRect(Math.round(x0), y, Math.round(x1) - Math.round(x0), 1);
        }
    });
}

/** One device pixel wide line (half a scene unit): fine strokes. */
function line (ctx: Ctx, ax: number, ay: number, bx: number, by: number, color: string): void
{
    let x0 = Math.round(ax * D); let y0 = Math.round(ay * D);
    const x1 = Math.round(bx * D); const y1 = Math.round(by * D);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    device(ctx, () => {
        ctx.fillStyle = color;
        for (;;)
        {
            ctx.fillRect(x0, y0, 1, 1);
            if (x0 === x1 && y0 === y1) break;
            const e2 = 2 * err;
            if (e2 >= dy) { err += dy; x0 += sx; }
            if (e2 <= dx) { err += dx; y0 += sy; }
        }
    });
}


/** Filled pixel circle / ellipse, rasterized at device resolution. */
function ellipse (ctx: Ctx, cx: number, cy: number, rx: number, ry: number, color: string): void
{
    const CX = cx * D; const CY = cy * D; const RX = rx * D; const RY = ry * D;
    device(ctx, () => {
        ctx.fillStyle = color;
        for (let y = -Math.round(RY); y <= Math.round(RY); y++)
        {
            const w = RX * Math.sqrt(Math.max(0, 1 - (y * y) / (RY * RY)));
            ctx.fillRect(Math.round(CX - w), Math.round(CY + y), Math.max(1, Math.round(2 * w) + 1), 1);
        }
    });
}


function vgradient (ctx: Ctx, x: number, y: number, w: number, h: number, from: string, to: string, steps = 16): void
{
    const a = hex(from);
    const b = hex(to);
    for (let i = 0; i < steps; i++)
    {
        const t = i / (steps - 1);
        const c = `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
        const y0 = y + Math.floor((h * i) / steps);
        const y1 = y + Math.floor((h * (i + 1)) / steps);
        rect(ctx, x, y0, w, y1 - y0, c);
    }
}

function hex (color: string): [number, number, number]
{
    const v = parseInt(color.replace('#', ''), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}


/** Lighten (amt > 0) or darken (amt < 0) a hex colour. */
function shade (color: string, amt: number): string
{
    const [r, g, b] = hex(color);
    const f = (c: number): number => Math.max(0, Math.min(255, Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt))));
    return `#${[f(r), f(g), f(b)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * One device-pixel outline around the opaque shapes of a region (scene units), the classic
 * pixel-art way to give sprites depth and separate them from busy backgrounds.
 */
function outline (ctx: Ctx, x: number, y: number, w: number, h: number, color = '#1a0f0c'): void
{
    const X = Math.round(x * D); const Y = Math.round(y * D); const W = Math.round(w * D); const H = Math.round(h * D);
    device(ctx, () => {
        const img = ctx.getImageData(X, Y, W, H);
        const d = img.data;
        const solid = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < W && j < H && d[(j * W + i) * 4 + 3] > 140;
        const [r, g, b] = hex(color);
        const marks: number[] = [];
        for (let j = 0; j < H; j++)
        {
            for (let i = 0; i < W; i++)
            {
                if (d[(j * W + i) * 4 + 3] > 20) continue;
                if (solid(i - 1, j) || solid(i + 1, j) || solid(i, j - 1) || solid(i, j + 1)) marks.push((j * W + i) * 4);
            }
        }
        for (const k of marks) { d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = 255; }
        ctx.putImageData(img, X, Y);
    });
}

/** Multiply the alpha of each device row (holograms: scanlines and a fade to the projector). */
function rowAlpha (ctx: Ctx, fn: (deviceRow: number, unitY: number) => number): void
{
    device(ctx, () => {
        const W = ctx.canvas.width; const H = ctx.canvas.height;
        const img = ctx.getImageData(0, 0, W, H);
        for (let y = 0; y < H; y++)
        {
            const k = fn(y, y / D);
            for (let x = 0; x < W; x++) { const i = (y * W + x) * 4 + 3; img.data[i] = Math.round(img.data[i] * k); }
        }
        ctx.putImageData(img, 0, 0);
    });
}

/** Deterministic pseudo-random numbers for texture noise (same art on every load). */
function seeded (seed: number): () => number
{
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function chips (scene: Scene): void
{
    makeTexture(scene, 'casino-token', 12, 8, (c) => {
        ellipse(c, 6, 4, 5, 3, '#ffd38a'); ellipse(c, 6, 4, 3, 2, '#a87850'); rect(c, 5, 3, 2, 1, '#fff1c4');
        for (const a of [0, 1.6, 3.2, 4.8]) dot(c, 6 + Math.cos(a) * 4, 4 + Math.sin(a) * 2.5, '#fff1c4');
        outline(c, 0, 0, 12, 8, '#3a2410');
    });
    makeTexture(scene, 'casino-card-back', 44, 60, (c) => {
        rect(c, 0, 0, 44, 60, '#fff1d5'); rect(c, 2, 2, 40, 56, '#3a1f4a'); rect(c, 4, 4, 36, 52, '#4a2a60');
        for (let y = 6; y < 54; y += 6) for (let x = 6 + ((y / 6) % 2) * 3; x < 38; x += 6) px(c, x, y, '#7a52a0');
        rect(c, 16, 18, 12, 2, '#ffd38a'); rect(c, 18, 20, 8, 2, '#ffd38a'); rect(c, 20, 22, 4, 6, '#ffd38a');
        rect(c, 18, 28, 8, 2, '#ffd38a'); rect(c, 16, 30, 12, 2, '#ffd38a'); rect(c, 15, 16, 14, 1, '#a87850'); rect(c, 15, 33, 14, 1, '#a87850');
    });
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


/** The mini wheel in the lobby's casino alcove (texture key `wheel`, shown at 0.2 scale). */
function lobbyWheel (scene: Scene): void
{
    const S = 232;
    const c = S / 2;
    const R = 112;
    const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
    const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
    const step = (Math.PI * 2) / ORDER.length;
    makeTexture(scene, 'wheel', S, S, (ctx) => {
        ellipse(ctx, c, c, R + 4, R + 4, '#a87850');
        ellipse(ctx, c, c, R + 2, R + 2, '#3b2218');
        ORDER.forEach((n, i) => {
            const a0 = -Math.PI / 2 + (i - 0.5) * step;
            ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, R - 4, a0, a0 + step); ctx.closePath();
            ctx.fillStyle = n === 0 ? '#1f7a46' : RED.has(n) ? '#b3243a' : '#1a1a1f'; ctx.fill();
        });
        ellipse(ctx, c, c, 70, 70, '#6b4128');
        for (let k = 0; k < 8; k++)
        {
            const a = (k / 8) * Math.PI * 2;
            line(ctx, c + Math.cos(a) * 20, c + Math.sin(a) * 20, c + Math.cos(a) * 68, c + Math.sin(a) * 68, '#d8b070');
        }
        ellipse(ctx, c, c, 22, 22, '#d8b070'); ellipse(ctx, c, c, 10, 10, '#f0d090');
    });
}

/** Le Croupier: an amber hologram with a visor and a bow tie. Frames: idle, blink, deal, shuffle. */
function croupierSprite (scene: Scene): void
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

function salon (scene: Scene): void
{
    makeTexture(scene, 'casino-bg', 640, 360, (ctx) => {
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

/** Casino textures, one boot step each (the Boot scene runs them with the museum's own steps). */
export const CASINO_ART_STEPS: Array<(scene: Scene) => void> = [chips, wheelBowl, wheelRotor, lobbyWheel, croupierSprite, salon];
