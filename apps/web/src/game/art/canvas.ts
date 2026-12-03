import type { Scene } from 'phaser';

// Crisp pixel drawing on 2D canvases: every shape is filled with whole-pixel rects, so nothing is
// antialiased. All art in the game is original and generated here at boot (no image assets).

export type Ctx = CanvasRenderingContext2D;
export interface Pt { x: number; y: number }

export function makeTexture (scene: Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void): void
{
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const tex = scene.textures.createCanvas(key, w, h);
    if (!tex) throw new Error(`texture ${key}`);
    const ctx = tex.getContext();
    ctx.imageSmoothingEnabled = false;
    draw(ctx);
    tex.refresh();
}

export function rect (ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void
{
    if (w <= 0 || h <= 0) return;
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function px (ctx: Ctx, x: number, y: number, color: string): void
{
    rect(ctx, x, y, 1, 1, color);
}

/** Scanline fill of a convex polygon with whole pixels. */
export function poly (ctx: Ctx, pts: Pt[], color: string): void
{
    const ys = pts.map((p) => p.y);
    const minY = Math.floor(Math.min(...ys));
    const maxY = Math.ceil(Math.max(...ys));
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
}

export function line (ctx: Ctx, x0: number, y0: number, x1: number, y1: number, color: string): void
{
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    ctx.fillStyle = color;
    for (;;)
    {
        ctx.fillRect(x0, y0, 1, 1);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
    }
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

/** Filled pixel circle / ellipse. */
export function ellipse (ctx: Ctx, cx: number, cy: number, rx: number, ry: number, color: string): void
{
    ctx.fillStyle = color;
    for (let y = -ry; y <= ry; y++)
    {
        const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
        ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
    }
}

/** Semicircle-topped arch: straight sides from `bottom` up to the arch springline at `top + r`. */
export function arch (ctx: Ctx, cx: number, top: number, r: number, bottom: number, color: string): void
{
    ctx.fillStyle = color;
    for (let y = Math.round(top); y < bottom; y++)
    {
        const dy = top + r - y;
        const w = dy > 0 ? Math.round(Math.sqrt(Math.max(0, r * r - dy * dy))) : r;
        ctx.fillRect(Math.round(cx - w), y, w * 2, 1);
    }
}

export function vgradient (ctx: Ctx, x: number, y: number, w: number, h: number, from: string, to: string, steps = 8): void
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
    makeTexture(scene, dst, source.width, source.height, (ctx) => {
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
}
