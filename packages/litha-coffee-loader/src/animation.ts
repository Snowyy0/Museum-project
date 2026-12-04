/*
 * Pixel-art SVG for the loader: the Litha espresso machine, the three cups, steam, sparkles
 * and the MUSEA hologram. Everything is drawn from rectangles on a small grid so it stays crisp
 * at any size, weighs a few kilobytes and needs no image request.
 *
 * Motion is driven by CSS (see styles.ts) through two custom properties set on the panel:
 *   --fill  0 → 1, the share of the cup that is filled
 *   --p     0 → 100, the reported progress (bar width)
 * so updating progress never starts a JavaScript animation loop.
 */

export type Beverage = 'ristretto' | 'espresso' | 'long' | 'creme' | 'cappuccino' | 'latte';

export interface BeverageSpec {
    /** Visible French name. */
    label: string;
    /** Glass box on the 96 × 96 grid. The interior is one pixel in from each wall and two from the bottom. */
    glass: { x: number; y: number; w: number; h: number };
    /** Share of the interior filled at 100 %. */
    maxLevel: number;
    /** Height of the light layer floating on top: crema for coffee, milk foam for a cappuccino. */
    topLayer: number;
    topColor: string;
    /** Colour of the drink itself: black coffee, or lighter once milk is in. */
    liquid: string;
    handle: boolean;
}

/** In menu order, from the shortest to the longest drink. Every interior ends at y = 80, where the streams stop. */
export const BEVERAGES: Record<Beverage, BeverageSpec> = {
    ristretto: { label: 'Ristretto', glass: { x: 42, y: 71, w: 12, h: 11 }, maxLevel: 0.72, topLayer: 1, topColor: 'var(--lc-crema)', liquid: 'var(--lc-coffee)', handle: false },
    espresso: { label: 'Espresso', glass: { x: 41, y: 67, w: 14, h: 15 }, maxLevel: 0.86, topLayer: 1, topColor: 'var(--lc-crema)', liquid: 'var(--lc-coffee)', handle: false },
    long: { label: 'Café long', glass: { x: 40, y: 61, w: 16, h: 21 }, maxLevel: 0.9, topLayer: 1, topColor: 'var(--lc-crema)', liquid: 'var(--lc-coffee)', handle: false },
    creme: { label: 'Café crème', glass: { x: 39, y: 66, w: 17, h: 16 }, maxLevel: 0.9, topLayer: 2, topColor: 'var(--lc-cream-top)', liquid: 'var(--lc-creme)', handle: true },
    cappuccino: { label: 'Cappuccino', glass: { x: 38, y: 66, w: 18, h: 16 }, maxLevel: 0.92, topLayer: 4, topColor: 'var(--lc-foam)', liquid: 'var(--lc-coffee)', handle: true },
    latte: { label: 'Latte macchiato', glass: { x: 41, y: 60, w: 14, h: 22 }, maxLevel: 0.92, topLayer: 5, topColor: 'var(--lc-foam)', liquid: 'var(--lc-latte)', handle: false }
};

export function isBeverage (value: unknown): value is Beverage
{
    return typeof value === 'string' && Object.prototype.hasOwnProperty.call(BEVERAGES, value);
}

/** The interior of a glass: where the coffee goes. */
export function interior (b: Beverage): { x: number; y: number; w: number; h: number }
{
    const g = BEVERAGES[b].glass;
    return { x: g.x + 1, y: g.y, w: g.w - 2, h: g.h - 2 };
}

/** Visual stage for a progress value, used for steam strength and messages. */
export type Stage = 'empty' | 'start' | 'half' | 'almost' | 'full';

export function stageFor (progress: number): Stage
{
    if (progress >= 100) return 'full';
    if (progress >= 75) return 'almost';
    if (progress >= 50) return 'half';
    if (progress > 0) return 'start';
    return 'empty';
}

const r = (x: number, y: number, w: number, h: number, fill: string, cls = ''): string =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${cls ? ` class="${cls}"` : ''}/>`;

const OUT = 'var(--lc-outline)';
const G = 'var(--lc-primary)';
const GD = 'var(--lc-primary-dark)';
const GL = 'var(--lc-primary-light)';
const CH = 'var(--lc-chrome)';
const CHD = 'var(--lc-chrome-dark)';
const CREAM = 'var(--lc-cream)';
const GOLD = 'var(--lc-accent)';

function leaf (x: number, y: number, fill: string): string
{
    // A 5 × 5 pixel leaf pointing up-right.
    return r(x + 2, y, 3, 1, fill) + r(x + 1, y + 1, 4, 1, fill) + r(x, y + 2, 4, 1, fill) + r(x, y + 3, 3, 1, fill) + r(x, y + 4, 1, 1, fill);
}

/** Small two-leaf emblem used on the machine plate and in the header badge. */
export function emblem (): string
{
    return `<svg class="emblem" viewBox="0 0 14 9" aria-hidden="true" focusable="false">`
        + leaf(0, 0, 'currentColor') + `<g transform="translate(14 0) scale(-1 1)">${leaf(0, 0, 'currentColor')}</g>`
        + r(6, 5, 2, 4, 'currentColor') + `</svg>`;
}

function glass (b: Beverage): string
{
    const s = BEVERAGES[b];
    const { x, y, w, h } = s.glass;
    const inn = interior(b);
    const wall = 'var(--lc-glass)';
    let out = `<g class="cup cup--${b}">`;
    // Saucer under the cappuccino cup.
    if (s.handle) out += r(x - 3, y + h - 1, w + 6, 2, CREAM) + r(x - 3, y + h, w + 6, 1, 'var(--lc-beige)');
    // Liquid: one coffee column scaled from the bottom, and a light top layer that rides the surface.
    out += `<g class="liquid-wrap" style="--h:${inn.h}px">`
        + `<rect class="liquid" x="${inn.x}" y="${inn.y}" width="${inn.w}" height="${inn.h}" fill="${s.liquid}"/>`
        + `<rect class="liquid-dark" x="${inn.x}" y="${inn.y + inn.h - 3}" width="${inn.w}" height="3" fill="var(--lc-coffee-dark)"/>`
        + `<g class="surface">`
        + r(inn.x, inn.y + inn.h - s.topLayer, inn.w, s.topLayer, s.topColor)
        + r(inn.x + 2, inn.y + inn.h - s.topLayer, 3, 1, '#fff6e6', 'shine')
        + `</g></g>`;
    // Glass walls and highlights drawn over the liquid.
    out += r(x, y, 1, h, wall) + r(x + w - 1, y, 1, h, wall) + r(x, y + h - 2, w, 2, wall)
        + r(x + 2, y + 2, 1, Math.max(3, h - 7), '#ffffff', 'glint')
        + r(x - 1, y, 2, 1, wall) + r(x + w - 1, y, 2, 1, wall);
    if (s.handle) out += r(x + w, y + 3, 3, 1, wall) + r(x + w + 2, y + 3, 1, 7, wall) + r(x + w, y + 9, 3, 1, wall);
    return out + `</g>`;
}

function steam (b: Beverage): string
{
    const { x, w, y } = BEVERAGES[b].glass;
    const cx = x + Math.floor(w / 2);
    const top = y - 3;
    const puffs = [[-4, 0], [-1, 2], [2, 0], [5, 1], [0, 1], [3, 3]];
    return `<g class="steam" aria-hidden="true">${puffs.map(([dx, dy], i) => `<rect class="puff" style="--i:${i}" x="${cx + dx}" y="${top + dy}" width="2" height="2" fill="var(--lc-steam)"/>`).join('')}</g>`;
}

function sparkles (b: Beverage): string
{
    const { x, y, w } = BEVERAGES[b].glass;
    const star = (cx: number, cy: number, i: number): string =>
        `<g class="sparkle" style="--i:${i}">${r(cx, cy - 2, 1, 5, GOLD)}${r(cx - 2, cy, 5, 1, GOLD)}${r(cx, cy, 1, 1, '#fff8dd')}</g>`;
    return `<g class="sparkles" aria-hidden="true">${star(x - 5, y + 4, 0)}${star(x + w + 4, y + 1, 1)}${star(x + w + 6, y + 10, 2)}</g>`;
}

/** The whole machine scene, with every cup present: CSS shows the selected one. */
export function machineSvg (brand: string): string
{
    let s = `<svg class="machine" viewBox="0 0 96 96" aria-hidden="true" focusable="false" shape-rendering="crispEdges">`;
    // Shadow on the counter and a few beans spilled beside the machine.
    // Wooden counter, drawn wider than the view box: the scene crops it to its own width.
    s += r(-300, 92, 696, 40, 'var(--lc-counter)') + r(-300, 92, 696, 1, 'var(--lc-counter-light)') + r(-300, 98, 696, 1, 'rgb(0 0 0 / .12)');
    s += r(6, 93, 84, 2, 'rgb(0 0 0 / .3)');
    s += `<g class="beans">${[[0, 90], [3, 89], [5, 90], [88, 90], [91, 89], [93, 90]].map(([x, y]) => r(x, y, 2, 1, '#5a3214') + r(x, y + 1, 2, 1, '#3b1f0c')).join('')}</g>`;
    // Cup warmer with two upturned cups.
    s += r(14, 8, 68, 2, CHD) + r(14, 10, 2, 5, CHD) + r(80, 10, 2, 5, CHD);
    s += r(25, 2, 11, 6, OUT) + r(37, 2, 11, 6, OUT) + r(54, 1, 8, 7, CHD) + r(63, 1, 8, 7, CHD);
    s += r(26, 3, 9, 5, CREAM) + r(26, 3, 9, 1, '#fffdf6') + r(38, 3, 9, 5, CREAM) + r(38, 3, 9, 1, '#fffdf6');
    s += r(55, 2, 6, 6, 'var(--lc-glass)') + r(64, 2, 6, 6, 'var(--lc-glass)');
    // Upper body.
    s += r(12, 15, 72, 32, OUT) + r(13, 16, 70, 30, G) + r(13, 16, 70, 2, GL) + r(13, 42, 70, 4, GD) + r(13, 19, 70, 1, CH);
    // Brand plate.
    s += r(33, 22, 30, 15, OUT) + r(34, 23, 28, 13, CREAM) + r(34, 23, 28, 1, '#fffaf0');
    s += `<g transform="translate(43 24)" fill="${G}">${leaf(0, 0, G)}<g transform="translate(10 0) scale(-1 1)">${leaf(0, 0, G)}</g>${r(4, 4, 2, 2, G)}</g>`;
    s += `<text class="brand" x="48" y="35" text-anchor="middle" fill="${GD}">${escapeXml(brand)}</text>`;
    // Pressure gauge, power lamp and two buttons.
    s += `<circle cx="23" cy="30" r="6.5" fill="${CH}"/><circle cx="23" cy="30" r="5" fill="#fbf6ea"/>`;
    s += `<rect class="needle" x="22.5" y="25.5" width="1" height="5" fill="#b3261e"/>`;
    s += r(22, 29, 2, 2, OUT);
    s += r(69, 23, 7, 7, OUT) + `<rect class="lamp" x="70" y="24" width="5" height="5" fill="#ff9a3c"/>`;
    s += r(67, 33, 5, 4, CHD) + r(67, 33, 5, 1, CH) + r(74, 33, 5, 4, CHD) + r(74, 33, 5, 1, CH);
    // Lower frame: two side columns around a recessed back panel.
    s += r(24, 47, 48, 36, 'var(--lc-recess)') + r(24, 47, 48, 2, 'rgb(0 0 0 / .3)');
    s += r(12, 47, 13, 38, OUT) + r(13, 47, 11, 37, G) + r(13, 47, 2, 37, GL);
    s += r(71, 47, 13, 38, OUT) + r(72, 47, 11, 37, G) + r(81, 47, 2, 37, GD);
    // Steam wand on the right.
    s += r(84, 38, 3, 2, CHD) + r(86, 40, 2, 30, CH) + r(86, 40, 1, 30, '#f4f6f7') + r(85, 70, 4, 4, CHD);
    // Group head, portafilter and handle.
    s += r(37, 47, 22, 5, OUT) + r(38, 47, 20, 4, CH) + r(38, 47, 20, 1, '#f4f6f7');
    s += r(39, 52, 18, 4, OUT) + r(40, 52, 16, 3, CHD);
    s += r(57, 52, 17, 3, OUT) + r(58, 53, 15, 1, '#3a3a3a') + r(73, 51, 4, 5, OUT);
    s += r(43, 56, 3, 3, CHD) + r(50, 56, 3, 3, CHD) + r(43, 58, 3, 1, OUT) + r(50, 58, 3, 1, OUT);
    // Coffee streams: drawn before the cups so the liquid covers them.
    s += `<g class="streams"><rect class="stream" x="44" y="59" width="1" height="21" fill="var(--lc-coffee)"/><rect class="stream" x="51" y="59" width="1" height="21" fill="var(--lc-coffee)"/>`
        + `<line class="stream-flow" x1="44.5" y1="59" x2="44.5" y2="80"/><line class="stream-flow" x1="51.5" y1="59" x2="51.5" y2="80"/></g>`;
    s += `<rect class="drip" x="44" y="59" width="1" height="2" fill="var(--lc-coffee)"/>`;
    // Drip tray and base.
    s += r(23, 82, 50, 4, OUT) + r(24, 82, 48, 3, CH);
    for (let i = 0; i < 11; i++) s += r(26 + i * 4, 83, 2, 1, CHD);
    s += r(10, 85, 76, 7, OUT) + r(11, 85, 74, 6, G) + r(11, 85, 74, 1, GL) + r(11, 90, 74, 1, GD);
    s += r(14, 92, 6, 2, OUT) + r(76, 92, 6, 2, OUT);
    // Cups, steam and sparkles for each beverage; only the selected one is displayed.
    for (const b of Object.keys(BEVERAGES) as Beverage[])
    {
        s += `<g class="drink" data-beverage="${b}">${glass(b)}${steam(b)}${sparkles(b)}</g>`;
    }
    return s + `</svg>`;
}

/**
 * MUSEA, the museum's holographic guide, drawn on the same 26 × 44 grid as her in-game sprite.
 * Two arm poses: presenting while the coffee pours, waving once it is ready.
 */
export function museaSvg (): string
{
    const c1 = '#78f2eb';
    const c2 = '#3fc9d6';
    const c3 = '#1f8fa8';
    const hi = '#e8fffd';
    let s = `<svg class="musea" viewBox="0 0 26 44" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><g class="musea-body">`;
    s += r(11, 0, 4, 3, c2) + r(12, 0, 2, 1, hi);
    s += r(8, 3, 10, 9, c2) + r(9, 4, 8, 7, c1) + r(8, 3, 10, 2, c3);
    s += r(7, 4, 2, 9, c3) + r(17, 4, 2, 9, c3);
    s += `<g class="eyes">${r(10, 7, 1, 1, hi)}${r(15, 7, 1, 1, hi)}</g>`;
    s += r(11, 9, 4, 1, c2) + r(12, 12, 2, 1, c2);
    s += r(8, 13, 10, 10, c2) + r(9, 13, 8, 2, c1);
    s += r(11, 16, 4, 1, hi) + r(12, 17, 2, 2, hi) + r(11, 19, 4, 1, hi);
    s += r(6, 14, 2, 8, c3) + r(6, 22, 2, 1, c1);
    s += `<g class="arm-present">${r(18, 15, 5, 2, c3)}${r(23, 14, 2, 3, c1)}</g>`;
    s += `<g class="arm-wave">${r(18, 11, 2, 6, c3)}${r(19, 8, 2, 3, c1)}</g>`;
    const skirt = [[7, 23, 12], [6, 27, 14], [5, 31, 16], [4, 35, 18], [3, 39, 20]];
    skirt.forEach(([x, y, w], i) => { s += r(x, y, w, 4, i % 2 ? c3 : c2) + r(x + 2, y, 2, 4, c1); });
    return s + `</g></svg>`;
}

/** A small filled cup for the drink menu. */
export function cupThumb (b: Beverage): string
{
    const { x, w } = BEVERAGES[b].glass;
    const pad = BEVERAGES[b].handle ? 4 : 2;
    return `<svg class="thumb" viewBox="${x - pad} 58 ${w + pad * 2} 26" aria-hidden="true" focusable="false" shape-rendering="crispEdges" style="--fill:${BEVERAGES[b].maxLevel}">${glass(b)}</svg>`;
}

/** Cup icon beside the progress bar. */
export function cupIcon (): string
{
    return `<svg class="cup-icon" viewBox="0 0 16 14" aria-hidden="true" focusable="false" shape-rendering="crispEdges">`
        + r(5, 0, 1, 2, 'currentColor') + r(8, 0, 1, 2, 'currentColor') + r(11, 0, 1, 2, 'currentColor')
        + r(2, 4, 11, 6, 'currentColor') + r(3, 10, 9, 1, 'currentColor') + r(13, 5, 2, 1, 'currentColor') + r(14, 5, 1, 4, 'currentColor') + r(13, 8, 2, 1, 'currentColor')
        + r(0, 12, 16, 2, 'currentColor') + `</svg>`;
}

export function escapeXml (text: string): string
{
    return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}
