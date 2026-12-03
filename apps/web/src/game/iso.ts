// Isometric grid used by the wing rooms. Grid x runs towards the bottom-right, grid y towards the bottom-left.

export const TILE_W = 40;
export const TILE_H = 20;
export const GRID = 11;
export const WALL_H = 78;
export const ORIGIN = { x: 320, y: 92 };

export interface Pt { x: number; y: number }

export function corner (gx: number, gy: number): Pt
{
    return { x: ORIGIN.x + ((gx - gy) * TILE_W) / 2, y: ORIGIN.y + ((gx + gy) * TILE_H) / 2 };
}

/** Screen position of a grid point (feet of a character). */
export const toScreen = corner;

/** A screen-space direction converted to grid deltas, so "up" walks up the screen. */
export function screenDirToGrid (sx: number, sy: number): Pt
{
    const a = sx / (TILE_W / 2);
    const b = sy / (TILE_H / 2);
    return { x: (a + b) / 2, y: (b - a) / 2 };
}

export function screenToGrid (x: number, y: number): Pt
{
    return screenDirToGrid(x - ORIGIN.x, y - ORIGIN.y);
}

/** Point on the back-right wall (along grid y = 0) at tile distance t and height h. */
export function rightWall (t: number, h: number): Pt
{
    const c = corner(t, 0);
    return { x: c.x, y: c.y - h };
}

/** Point on the back-left wall (along grid x = 0). */
export function leftWall (t: number, h: number): Pt
{
    const c = corner(0, t);
    return { x: c.x, y: c.y - h };
}
