import type { Scene, Textures } from 'phaser';

// Crisp pixel drawing on 2D canvases: every shape is filled with whole device-pixel rects, so nothing
// is antialiased. All art in the game is original and generated here at boot (no image assets).
//
// Pixel density: textures are drawn at D device pixels per scene unit. Callers keep working in scene
// units (and may use half units for fine detail); shapes are rasterized at device resolution, so
// arches, diamonds, circles and lines get 2× finer edges. Scenes show textures at scale S = 1 / D
// under a camera zoom of D, so one texture pixel is one canvas pixel.

export const D = 2;
export const S = 1 / D;

export type Ctx = CanvasRenderingContext2D;
export interface Pt { x: number; y: number }

export function makeTexture (scene: Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void): void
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
export function addFrame (scene: Scene, key: string, name: string, x: number, y: number, w: number, h: number): void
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

export function rect (ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void
{
    if (w <= 0 || h <= 0) return;
    const x0 = Math.round(x * D);
    const y0 = Math.round(y * D);
    const x1 = Math.round((x + w) * D);
    const y1 = Math.round((y + h) * D);
    device(ctx, () => { ctx.fillStyle = color; ctx.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)); });
}

/** One device pixel: half a scene unit. For fine detail (eyes, highlights, stitching). */
export function dot (ctx: Ctx, x: number, y: number, color: string): void
{
    device(ctx, () => { ctx.fillStyle = color; ctx.fillRect(Math.round(x * D), Math.round(y * D), 1, 1); });
}

export function px (ctx: Ctx, x: number, y: number, color: string): void
{
    rect(ctx, x, y, 1, 1, color);
}

/** Scanline fill of a convex polygon with whole pixels. */
export function poly (ctx: Ctx, input: Pt[], color: string): void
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
export function line (ctx: Ctx, ax: number, ay: number, bx: number, by: number, color: string): void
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

export function polyline (ctx: Ctx, pts: Pt[], color: string, closed = true): void
{
    for (let i = 0; i < pts.length - (closed ? 0 : 1); i++)
    {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        line(ctx, a.x, a.y, b.x, b.y, color);
    }
}

/** Filled pixel circle / ellipse, rasterized at device resolution. */
export function ellipse (ctx: Ctx, cx: number, cy: number, rx: number, ry: number, color: string): void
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

/** Semicircle-topped arch: straight sides from `bottom` up to the arch springline at `top + r`. */
export function arch (ctx: Ctx, cx: number, top: number, r: number, bottom: number, color: string): void
{
    const CX = cx * D; const T = top * D; const R = r * D; const B = bottom * D;
    device(ctx, () => {
        ctx.fillStyle = color;
        for (let y = Math.round(T); y < B; y++)
        {
            const dy = T + R - (y + 0.5);
            const w = dy > 0 ? Math.sqrt(Math.max(0, R * R - dy * dy)) : R;
            ctx.fillRect(Math.round(CX - w), y, Math.round(2 * w), 1);
        }
    });
}

export function vgradient (ctx: Ctx, x: number, y: number, w: number, h: number, from: string, to: string, steps = 16): void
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

export function hex (color: string): [number, number, number]
{
    const v = parseInt(color.replace('#', ''), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

export function toCss (n: number): string
{
    return `#${n.toString(16).padStart(6, '0')}`;
}

/** Lighten (amt > 0) or darken (amt < 0) a hex colour. */
export function shade (color: string, amt: number): string
{
    const [r, g, b] = hex(color);
    const f = (c: number): number => Math.max(0, Math.min(255, Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt))));
    return `#${[f(r), f(g), f(b)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Copy a canvas texture as a faded, desaturated memory. */
export function greyCopy (scene: Scene, src: string, dst: string): void
{
    const source = scene.textures.get(src).getSourceImage() as HTMLCanvasElement;
    makeTexture(scene, dst, source.width / D, source.height / D, (ctx) => {
        device(ctx, () => {
            ctx.drawImage(source, 0, 0);
            const img = ctx.getImageData(0, 0, source.width, source.height);
            const d = img.data;
            for (let i = 0; i < d.length; i += 4)
            {
                const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
                const v = Math.round(l * 0.6 + 62);
                d[i] = v; d[i + 1] = v; d[i + 2] = Math.min(255, v + 12);
                d[i + 3] = Math.round(d[i + 3] * 0.92);
            }
            ctx.putImageData(img, 0, 0);
        });
    });
}

/**
 * One device-pixel outline around the opaque shapes of a region (scene units), the classic
 * pixel-art way to give sprites depth and separate them from busy backgrounds.
 */
export function outline (ctx: Ctx, x: number, y: number, w: number, h: number, color = '#1a0f0c'): void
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
export function rowAlpha (ctx: Ctx, fn: (deviceRow: number, unitY: number) => number): void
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

/**
 * Automatic bevel at device resolution: pixels whose upper-left neighbour is empty catch the light,
 * pixels whose lower-right neighbour is empty fall into shade. Gives flat shapes volume.
 */
export function bevel (ctx: Ctx, x: number, y: number, w: number, h: number, light = 0.22, dark = 0.24): void
{
    const X = Math.round(x * D); const Y = Math.round(y * D); const W = Math.round(w * D); const H = Math.round(h * D);
    device(ctx, () => {
        const img = ctx.getImageData(X, Y, W, H);
        const d = img.data;
        const src = new Uint8ClampedArray(d);
        const a = (i: number, j: number): number => (i < 0 || j < 0 || i >= W || j >= H ? 0 : src[(j * W + i) * 4 + 3]);
        for (let j = 0; j < H; j++)
        {
            for (let i = 0; i < W; i++)
            {
                const k = (j * W + i) * 4;
                if (src[k + 3] < 140) continue;
                const lit = a(i - 1, j) < 140 || a(i, j - 1) < 140;
                const shaded = a(i + 1, j) < 140 || a(i, j + 1) < 140;
                if (lit && !shaded) for (let c = 0; c < 3; c++) d[k + c] = src[k + c] + (255 - src[k + c]) * light;
                else if (shaded && !lit) for (let c = 0; c < 3; c++) d[k + c] = src[k + c] * (1 - dark);
            }
        }
        ctx.putImageData(img, X, Y);
    });
}

/** Deterministic pseudo-random numbers for texture noise (same art on every load). */
export function seeded (seed: number): () => number
{
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
