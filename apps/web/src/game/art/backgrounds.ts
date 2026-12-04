import type { Scene } from 'phaser';
import { WINGS, type Wing, type WingId } from '@musea/shared';
import { makeTexture, rect, px, poly, polyline, ellipse, arch, vgradient, line, shade, toCss, type Ctx, type Pt } from './canvas';
import { corner, rightWall, leftWall, GRID, WALL_H } from '../iso';
import { ROOM_THEMES, type RoomTheme } from './roomThemes';

export const LOBBY_DOOR_X = [84, 196, 444, 556];
export const LOBBY_FLOOR_Y = 206;

function lobbyDoor (ctx: Ctx, cx: number, wing: Wing, index: number): void
{
    const top = 76;
    const accent = toCss(wing.accent);
    const theme = ROOM_THEMES[wing.id];
    arch(ctx, cx, top - 8, 48, LOBBY_FLOOR_Y, '#3b2218');
    arch(ctx, cx, top - 4, 44, LOBBY_FLOOR_Y, '#59362e');
    arch(ctx, cx, top, 40, LOBBY_FLOOR_Y, accent);
    arch(ctx, cx, top + 4, 36, LOBBY_FLOOR_Y, shade(accent, -0.55));
    // Inside: an atmospheric glimpse of the era room behind the door.
    arch(ctx, cx, top + 6, 34, LOBBY_FLOOR_Y, theme.backdrop);
    vgradient(ctx, cx - 30, top + 38, 60, LOBBY_FLOOR_Y - top - 38, theme.wallLeft, theme.floorA, 10);
    const light = shade(accent, 0.45);
    const glow = shade(accent, -0.22);
    const dark = shade(accent, -0.78);
    const x = cx;
    const y = 153;
    for (const [dx, dy] of [[-24, -12], [22, -8], [-19, 17], [19, 22], [26, 8]])
    {
        rect(ctx, x + dx, y + dy, 2, 2, glow);
    }
    // One silhouette per period makes the doors readable at a glance.
    switch (index)
    {
        case 0:
            // 2006-2015: warm atelier monitor + framed picture silhouette.
            rect(ctx, x - 14, y - 11, 28, 19, dark);
            rect(ctx, x - 12, y - 9, 24, 14, light);
            rect(ctx, x - 9, y - 6, 18, 9, glow);
            rect(ctx, x - 2, y + 8, 4, 5, light);
            rect(ctx, x - 9, y + 13, 18, 2, light);
            break;
        case 1:
            // 2016-2025: minimalist modern gallery grid & connected nodes.
            line(ctx, x - 10, y - 6, x + 9, y - 10, light);
            line(ctx, x - 10, y - 6, x - 4, y + 10, light);
            line(ctx, x + 9, y - 10, x + 12, y + 6, light);
            line(ctx, x - 4, y + 10, x + 12, y + 6, light);
            line(ctx, x - 4, y + 10, x + 9, y - 10, light);
            line(ctx, x - 10, y - 6, x + 12, y + 6, light);
            for (const [dx, dy] of [[-10, -6], [9, -10], [-4, 10], [12, 6], [2, -1]]) rect(ctx, x + dx - 2, y + dy - 2, 5, 5, light);
            break;
        case 2:
            // 2026-2035: solarpunk bio-dome & sprouting orbital leaf.
            arch(ctx, x, y - 14, 12, y + 12, dark);
            arch(ctx, x, y - 12, 10, y + 10, shade(accent, -0.35));
            rect(ctx, x - 1, y - 6, 2, 15, '#9ff0b8');
            ellipse(ctx, x - 4, y - 2, 4, 2, '#9ff0b8');
            ellipse(ctx, x + 4, y - 5, 4, 2, '#c8ffd4');
            ellipse(ctx, x, y - 9, 3, 3, light);
            rect(ctx, x - 12, y + 10, 24, 3, light);
            break;
        default:
            // 2036-2046: celestial ringed planet & golden starlight.
            ellipse(ctx, x, y, 11, 9, glow);
            ellipse(ctx, x - 1, y - 1, 8, 7, light);
            line(ctx, x - 17, y + 8, x + 17, y - 8, dark);
            line(ctx, x - 17, y + 10, x + 17, y - 6, light);
            px(ctx, x - 15, y - 12, '#ffe7a8');
            px(ctx, x + 14, y + 11, '#8fd6ff');
    }
    rect(ctx, cx - 24, LOBBY_FLOOR_Y - 15, 48, 2, glow);
    rect(ctx, cx - 16, LOBBY_FLOOR_Y - 11, 32, 1, light);
    rect(ctx, cx - 34, LOBBY_FLOOR_Y - 4, 68, 4, shade(accent, -0.6));
    // Rivets and keystone.
    for (let yPos = top + 44; yPos < LOBBY_FLOOR_Y - 4; yPos += 12) { px(ctx, cx - 43, yPos, '#a87850'); px(ctx, cx + 42, yPos, '#a87850'); }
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
        rect(ctx, 316, 61, 8, 1, '#ffd38a'); rect(ctx, 318, 62, 4, 3, '#ffd38a'); rect(ctx, 316, 65, 8, 1, '#ffd38a');
        // Doors.
        WINGS.forEach((w, i) => lobbyDoor(ctx, LOBBY_DOOR_X[i], w, i));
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
            for (let x = offset - w; x < 640; x += w)
            {
                const pale = (Math.floor((x - offset) / w) + row) % 2;
                rect(ctx, x, y, w - 1, h - 1, pale ? '#b19a76' : '#937757');
                rect(ctx, x + 1, y + 1, w - 3, 1, pale ? '#c4aa81' : '#a38962');
                rect(ctx, x + 1, y + h - 3, w - 3, 1, pale ? '#9c7f57' : '#806344');
                rect(ctx, x + w - 8, y + 3, 4, 1, pale ? '#a58a63' : '#87694d');
            }
            rect(ctx, 0, y + h - 1, 640, 1, '#9c7f57');
            if (row % 3 === 2) rect(ctx, 0, y + h - 1, 640, 1, '#a87850');
            y += h;
            row++;
        }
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

function paintEraWalls (ctx: Ctx, wingId: WingId, theme: RoomTheme): void
{
    const H = WALL_H;
    const rightPts = [corner(0, 0), corner(GRID, 0), rightWall(GRID, H), rightWall(0, H)];
    const leftPts = [corner(0, GRID), corner(0, 0), leftWall(0, H), leftWall(GRID, H)];
    poly(ctx, rightPts, theme.wallRight);
    poly(ctx, leftPts, theme.wallLeft);

    const drawPattern = (pts: Pt[], motif: string, side: 'right' | 'left'): void => {
        const xs = pts.map((p) => p.x);
        const ys = pts.map((p) => p.y);
        const minX = Math.floor(Math.min(...xs));
        const maxX = Math.ceil(Math.max(...xs));
        const minY = Math.floor(Math.min(...ys));
        const maxY = Math.ceil(Math.max(...ys));

        if (wingId === '2006-2015')
        {
            // Vintage museum striped damask & warm brick frieze.
            for (let x = minX; x < maxX; x += 10)
            {
                for (let y = minY; y < maxY; y += 2)
                {
                    if (inside(pts, x, y)) px(ctx, x, y, motif);
                }
            }
            for (let y = minY; y < maxY; y += 12)
            {
                for (let x = minX + ((y / 12) % 2) * 5; x < maxX; x += 10)
                {
                    if (inside(pts, x, y)) { px(ctx, x, y, shade(motif, 0.14)); px(ctx, x + 1, y + 1, motif); px(ctx, x - 1, y + 1, motif); }
                }
            }
        }
        else if (wingId === '2016-2025')
        {
            // Smooth architectural concrete board-formed seams & subtle tie holes.
            const wallFn = side === 'right' ? rightWall : leftWall;
            for (const h of [34, 52, 68])
            {
                const a = wallFn(0.2, h);
                const b = wallFn(GRID - 0.1, h);
                line(ctx, a.x, a.y, b.x, b.y, motif);
            }
            for (let t = 1.5; t < GRID; t += 2)
            {
                const p0 = wallFn(t, 20);
                const p1 = wallFn(t, H - 5);
                line(ctx, p0.x, p0.y, p1.x, p1.y, motif);
                const dot = wallFn(t + 0.5, 43);
                px(ctx, dot.x, dot.y, shade(motif, -0.35));
            }
        }
        else if (wingId === '2026-2035')
        {
            // Solarpunk organic botanical trellis & living hanging vines.
            for (let y = minY; y < maxY; y += 10)
            {
                for (let x = minX + ((y / 10) % 2) * 7; x < maxX; x += 14)
                {
                    if (inside(pts, x, y))
                    {
                        px(ctx, x, y, motif);
                        px(ctx, x + 2, y + 2, motif);
                        px(ctx, x - 2, y + 2, motif);
                        px(ctx, x, y + 4, shade(motif, 0.18));
                    }
                }
            }
            const wallFn = side === 'right' ? rightWall : leftWall;
            const vineTs = side === 'right' ? [0.7, 3.5, 8.2, 10.5] : [0.8, 3.2, 6.2, 10.4];
            for (const t of vineTs)
            {
                for (let step = 0; step < 16; step++)
                {
                    const sway = Math.sin(step * 0.9 + t) * 0.08;
                    const p = wallFn(t + sway, H - 5 - step * 3);
                    rect(ctx, p.x, p.y, 2, 2, step % 3 === 0 ? '#5ea86b' : '#356b46');
                    if (step % 5 === 2) px(ctx, p.x + 2, p.y, '#b48cff');
                }
            }
        }
        else
        {
            // 2036-2046: Celestial observatory starry vaults & Art-Deco gold rays.
            const wallFn = side === 'right' ? rightWall : leftWall;
            for (let t = 1; t < GRID; t += 2)
            {
                const p0 = wallFn(t, 22);
                const p1 = wallFn(t, H - 5);
                line(ctx, p0.x, p0.y, p1.x, p1.y, motif);
            }
            for (let y = minY + 4; y < maxY - 12; y += 13)
            {
                for (let x = minX + 6; x < maxX - 6; x += 17)
                {
                    const hash = (x * 37 + y * 17) % 19;
                    if (hash < 4 && inside(pts, x, y))
                    {
                        px(ctx, x, y, hash === 0 ? '#ffe7a8' : hash === 1 ? '#8fd6ff' : '#4a5f99');
                    }
                }
            }
        }
    };

    drawPattern(rightPts, theme.wallRightMotif, 'right');
    drawPattern(leftPts, theme.wallLeftMotif, 'left');
}

function paintEraWainscotAndArchitecture (ctx: Ctx, wingId: WingId, theme: RoomTheme): void
{
    const H = WALL_H;
    // Lower wainscoting base.
    poly(ctx, [corner(0, 0), corner(GRID, 0), rightWall(GRID, 18), rightWall(0, 18)], theme.wainscotRight);
    poly(ctx, [corner(0, GRID), corner(0, 0), leftWall(0, 18), leftWall(GRID, 18)], theme.wainscotLeft);

    if (wingId === '2016-2025')
    {
        // Contemporary vertical birch acoustic wood slats!
        for (let t = 0.25; t < GRID; t += 0.35)
        {
            poly(ctx, [rightWall(t, 2), rightWall(t + 0.18, 2), rightWall(t + 0.18, 17), rightWall(t, 17)], theme.wainscotPanelRight);
            poly(ctx, [leftWall(t, 2), leftWall(t + 0.18, 2), leftWall(t + 0.18, 17), leftWall(t, 17)], theme.wainscotPanelLeft);
        }
    }
    else if (wingId === '2026-2035')
    {
        // Living vertical moss planters inlaid into warm sandstone wainscoting.
        for (let t = 0.4; t < GRID; t += 1)
        {
            poly(ctx, [rightWall(t, 4), rightWall(t + 0.78, 4), rightWall(t + 0.78, 15), rightWall(t, 15)], theme.wainscotPanelRight);
            poly(ctx, [leftWall(t, 4), leftWall(t + 0.78, 4), leftWall(t + 0.78, 15), leftWall(t, 15)], theme.wainscotPanelLeft);
            const rMoss = rightWall(t + 0.38, 10);
            const lMoss = leftWall(t + 0.38, 10);
            px(ctx, rMoss.x, rMoss.y, '#6bc97d'); px(ctx, rMoss.x + 2, rMoss.y + 2, '#9ff0b8');
            px(ctx, lMoss.x, lMoss.y, '#56a868'); px(ctx, lMoss.x - 2, lMoss.y + 1, '#85d69b');
        }
    }
    else if (wingId === '2036-2046')
    {
        // Fluted obsidian marble wainscoting with golden Art-Deco diamond bosses.
        for (let t = 0.4; t < GRID; t += 1)
        {
            poly(ctx, [rightWall(t, 3), rightWall(t + 0.8, 3), rightWall(t + 0.8, 16), rightWall(t, 16)], theme.wainscotPanelRight);
            poly(ctx, [leftWall(t, 3), leftWall(t + 0.8, 3), leftWall(t + 0.8, 16), leftWall(t, 16)], theme.wainscotPanelLeft);
            const rDot = rightWall(t + 0.4, 9.5);
            const lDot = leftWall(t + 0.4, 9.5);
            px(ctx, rDot.x, rDot.y, '#f0c060'); px(ctx, rDot.x, rDot.y - 1, '#ffe7a8');
            px(ctx, lDot.x, lDot.y, '#c69942');
        }
    }
    else
    {
        // 2006-2015: Classic raised mahogany museum panels.
        for (let t = 0.45; t < GRID; t += 1)
        {
            poly(ctx, [rightWall(t, 4), rightWall(t + 0.8, 4), rightWall(t + 0.8, 15), rightWall(t, 15)], theme.wainscotPanelRight);
            poly(ctx, [leftWall(t, 4), leftWall(t + 0.8, 4), leftWall(t + 0.8, 15), leftWall(t, 15)], theme.wainscotPanelLeft);
        }
    }

    // Chair rail & crown cornice.
    poly(ctx, [rightWall(0, 18), rightWall(GRID, 18), rightWall(GRID, 20), rightWall(0, 20)], theme.railRight);
    poly(ctx, [leftWall(0, 18), leftWall(GRID, 18), leftWall(GRID, 20), leftWall(0, 20)], theme.railLeft);
    poly(ctx, [rightWall(0, H - 5), rightWall(GRID, H - 5), rightWall(GRID, H), rightWall(0, H)], theme.corniceRight);
    poly(ctx, [leftWall(0, H - 5), leftWall(GRID, H - 5), leftWall(GRID, H), leftWall(0, H)], theme.corniceLeft);
    line(ctx, rightWall(0, H - 5).x, rightWall(0, H - 5).y, rightWall(GRID, H - 5).x, rightWall(GRID, H - 5).y, theme.railRight);
    line(ctx, leftWall(0, H - 5).x, leftWall(0, H - 5).y, leftWall(GRID, H - 5).x, leftWall(GRID, H - 5).y, theme.railLeft);

    // Corner architectural pillar.
    poly(ctx, [rightWall(-0.18, 0), rightWall(0.36, 0), rightWall(0.36, H + 6), rightWall(-0.18, H + 6)], theme.pillar);
    poly(ctx, [rightWall(-0.08, 0), rightWall(0.08, 0), rightWall(0.08, H + 4), rightWall(-0.08, H + 4)], theme.pillarHighlight);
    poly(ctx, [rightWall(-0.24, H - 4), rightWall(0.42, H - 4), rightWall(0.42, H + 2), rightWall(-0.24, H + 2)], theme.railRight);
}

function paintWallArt (ctx: Ctx, wingId: WingId, theme: RoomTheme, accent: string): void
{
    // Right wall museum paintings / murals flanking the central screen.
    const rightMurals: ReadonlyArray<readonly [number, number, number]> = [[1.15, 3.25, 0], [8.55, 10.35, 1]];
    for (const [t0, t1, idx] of rightMurals)
    {
        if (wingId === '2006-2015')
        {
            // Ornate gold-framed heritage museum paintings with top gallery picture lights.
            poly(ctx, [rightWall(t0, 28), rightWall(t1, 28), rightWall(t1, 66), rightWall(t0, 66)], '#c89752');
            poly(ctx, [rightWall(t0 + 0.1, 30), rightWall(t1 - 0.1, 30), rightWall(t1 - 0.1, 64), rightWall(t0 + 0.1, 64)], '#7a4f25');
            poly(ctx, [rightWall(t0 + 0.18, 32), rightWall(t1 - 0.18, 32), rightWall(t1 - 0.18, 62), rightWall(t0 + 0.18, 62)], idx === 0 ? '#2b3e52' : '#182b47');
            if (idx === 0)
            {
                // Landscape & aqueduct oil painting.
                poly(ctx, [rightWall(t0 + 0.2, 32), rightWall(t1 - 0.2, 32), rightWall(t1 - 0.2, 44), rightWall(t0 + 0.2, 44)], '#3f5e3e');
                const sun = rightWall(t0 + 0.65, 55);
                ellipse(ctx, sun.x, sun.y, 4, 4, '#ffd38a');
                const archMid = rightWall((t0 + t1) / 2, 43);
                rect(ctx, archMid.x - 10, archMid.y - 3, 20, 4, '#d9c29c');
                rect(ctx, archMid.x - 8, archMid.y, 4, 6, '#b89c72');
                rect(ctx, archMid.x + 4, archMid.y, 4, 6, '#b89c72');
            }
            else
            {
                // Connected blueprint painting.
                const a = rightWall(t0 + 0.45, 52);
                const b = rightWall(t0 + 1.05, 42);
                const c = rightWall(t1 - 0.45, 54);
                line(ctx, a.x, a.y, b.x, b.y, '#ffd38a');
                line(ctx, b.x, b.y, c.x, c.y, '#78f2eb');
                line(ctx, a.x, a.y, c.x, c.y, '#ff9c5a');
                ellipse(ctx, a.x, a.y, 2, 2, '#ffd38a');
                ellipse(ctx, b.x, b.y, 2, 2, '#78f2eb');
                ellipse(ctx, c.x, c.y, 2, 2, '#fff1d5');
            }
            // Picture light bar above the painting.
            const pl0 = rightWall(t0 + 0.55, 69);
            const pl1 = rightWall(t1 - 0.55, 69);
            line(ctx, pl0.x, pl0.y, pl1.x, pl1.y, '#ffd38a');
        }
        else if (wingId === '2016-2025')
        {
            // Minimalist modern art canvases in thin matte-black gallery frames with white mats.
            poly(ctx, [rightWall(t0, 28), rightWall(t1, 28), rightWall(t1, 66), rightWall(t0, 66)], '#14181d');
            poly(ctx, [rightWall(t0 + 0.1, 30), rightWall(t1 - 0.1, 30), rightWall(t1 - 0.1, 64), rightWall(t0 + 0.1, 64)], '#e8eceb');
            poly(ctx, [rightWall(t0 + 0.25, 33), rightWall(t1 - 0.25, 33), rightWall(t1 - 0.25, 61), rightWall(t0 + 0.25, 61)], idx === 0 ? '#1e3547' : '#263842');
            if (idx === 0)
            {
                // Bauhaus solar modern art.
                const c = rightWall(t0 + 0.85, 51);
                ellipse(ctx, c.x, c.y, 6, 6, '#f2b857');
                poly(ctx, [rightWall(t0 + 0.9, 34), rightWall(t1 - 0.3, 34), rightWall(t1 - 0.3, 47), rightWall(t0 + 0.9, 47)], '#5fd3c4');
                poly(ctx, [rightWall(t0 + 0.3, 34), rightWall(t0 + 0.85, 34), rightWall(t0 + 0.85, 42), rightWall(t0 + 0.3, 42)], '#e07254');
            }
            else
            {
                // Geometric turquoise wave diptych.
                for (let k = 0; k < 5; k++)
                {
                    const p = rightWall(t0 + 0.4 + k * 0.24, 41 + (k % 2) * 8);
                    ellipse(ctx, p.x, p.y, 3, 3, k % 2 === 0 ? '#5fd3c4' : '#f4f7f8');
                }
            }
        }
        else if (wingId === '2026-2035')
        {
            // Solarpunk botanical stained-glass & living fresco alcoves.
            poly(ctx, [rightWall(t0, 28), rightWall(t1, 28), rightWall(t1, 67), rightWall(t0, 67)], '#8d9b72');
            poly(ctx, [rightWall(t0 + 0.14, 31), rightWall(t1 - 0.14, 31), rightWall(t1 - 0.14, 64), rightWall(t0 + 0.14, 64)], '#162d2b');
            const stem0 = rightWall((t0 + t1) / 2, 33);
            const stem1 = rightWall((t0 + t1) / 2, 57);
            line(ctx, stem0.x, stem0.y, stem1.x, stem1.y, '#7bd98c');
            for (let k = 0; k < 4; k++)
            {
                const p = rightWall((t0 + t1) / 2 + (k % 2 === 0 ? -0.35 : 0.35), 39 + k * 5);
                ellipse(ctx, p.x, p.y, 4, 2, k % 2 === 0 ? '#53b86d' : '#9ff0b8');
            }
            const bloom = rightWall((t0 + t1) / 2, 58);
            ellipse(ctx, bloom.x, bloom.y, 4, 4, idx === 0 ? '#b48cff' : '#ffd87a');
            ellipse(ctx, bloom.x, bloom.y, 2, 2, '#fff5e6');
        }
        else
        {
            // 2036-2046: Stepped Art-Deco gold-framed celestial frescoes.
            poly(ctx, [rightWall(t0, 28), rightWall(t1, 28), rightWall(t1, 67), rightWall(t0, 67)], '#f0c060');
            poly(ctx, [rightWall(t0 + 0.1, 30), rightWall(t1 - 0.1, 30), rightWall(t1 - 0.1, 65), rightWall(t0 + 0.1, 65)], '#0b122b');
            const center = rightWall((t0 + t1) / 2, 48);
            if (idx === 0)
            {
                // Astrolabe & ringed world painting.
                ellipse(ctx, center.x, center.y, 8, 8, '#1b2b59');
                ellipse(ctx, center.x, center.y, 5, 5, '#f0c060');
                ellipse(ctx, center.x - 1, center.y - 1, 3, 3, '#ffe7a8');
                line(ctx, center.x - 12, center.y + 4, center.x + 12, center.y - 4, '#8fd6ff');
            }
            else
            {
                // Constellation star-chart.
                const pts = [
                    rightWall(t0 + 0.35, 56),
                    rightWall(t0 + 0.75, 45),
                    rightWall(t0 + 1.15, 54),
                    rightWall(t1 - 0.35, 40)
                ];
                polyline(ctx, pts, '#f0c060', false);
                for (const p of pts) ellipse(ctx, p.x, p.y, 2, 2, '#ffe7a8');
            }
        }
    }

    // Center wall screen frame (animated content drawn by Wing.drawScreen()).
    poly(ctx, [rightWall(4.15, 25), rightWall(7.85, 25), rightWall(7.85, 71), rightWall(4.15, 71)], theme.screenFrame);
    if (wingId === '2006-2015')
    {
        // Chunky 2000s bezel highlight + green power LED.
        const led = rightWall(7.65, 27);
        rect(ctx, led.x, led.y, 2, 2, '#5dff9d');
    }
    else if (wingId === '2036-2046')
    {
        // Stepped Art-Deco inner border.
        poly(ctx, [rightWall(4.25, 27), rightWall(7.75, 27), rightWall(7.75, 69), rightWall(4.25, 69)], '#1a2448');
    }
    poly(ctx, [rightWall(4.35, 29), rightWall(7.65, 29), rightWall(7.65, 67), rightWall(4.35, 67)], theme.screenBg);

    // Left wall framed gallery paintings / posters.
    const leftArt: ReadonlyArray<readonly [number, number, number]> = [[1.25, 2.75, 0], [4.15, 5.65, 1]];
    for (const [t0, t1, idx] of leftArt)
    {
        const frameColor = wingId === '2016-2025' ? '#161b21' : wingId === '2026-2035' ? '#8d9b72' : wingId === '2036-2046' ? '#f0c060' : '#c89752';
        const matColor = wingId === '2016-2025' ? '#e8eceb' : wingId === '2006-2015' ? '#efe2c6' : theme.wallLeftMotif;
        const innerColor = wingId === '2006-2015' ? (idx === 0 ? '#4d2c28' : '#263847')
            : wingId === '2016-2025' ? (idx === 0 ? '#1b4752' : '#2c3947')
            : wingId === '2026-2035' ? '#142b29'
            : '#0c132d';
        poly(ctx, [leftWall(t0, 31), leftWall(t1, 31), leftWall(t1, 65), leftWall(t0, 65)], frameColor);
        poly(ctx, [leftWall(t0 + 0.1, 33), leftWall(t1 - 0.1, 33), leftWall(t1 - 0.1, 63), leftWall(t0 + 0.1, 63)], matColor);
        poly(ctx, [leftWall(t0 + 0.22, 36), leftWall(t1 - 0.22, 36), leftWall(t1 - 0.22, 60), leftWall(t0 + 0.22, 60)], innerColor);
        const c = leftWall((t0 + t1) / 2, 48);
        if (wingId === '2006-2015')
        {
            ellipse(ctx, c.x, c.y - 2, 5, 5, idx === 0 ? '#ffb35c' : '#78c8ff');
            rect(ctx, c.x - 6, c.y + 3, 12, 5, idx === 0 ? '#7a3b2e' : '#3d5e48');
        }
        else if (wingId === '2016-2025')
        {
            rect(ctx, c.x - 5, c.y - 5, 10, 5, '#5fd3c4');
            ellipse(ctx, c.x + 2, c.y + 3, 4, 4, idx === 0 ? '#f0a65a' : '#e8eceb');
        }
        else if (wingId === '2026-2035')
        {
            ellipse(ctx, c.x, c.y, 6, 4, '#4ca866');
            ellipse(ctx, c.x, c.y - 2, 3, 3, '#b48cff');
            px(ctx, c.x, c.y - 2, '#fff5e6');
        }
        else
        {
            ellipse(ctx, c.x, c.y, 5, 5, accent);
            ellipse(ctx, c.x + 2, c.y - 1, 4, 4, '#0c132d');
            px(ctx, c.x - 5, c.y - 6, '#ffe7a8');
            px(ctx, c.x + 5, c.y + 5, '#8fd6ff');
        }
    }
}

function paintEraFloor (ctx: Ctx, wingId: WingId, theme: RoomTheme): void
{
    for (let gx = 0; gx < GRID; gx++)
    {
        for (let gy = 0; gy < GRID; gy++)
        {
            const pts = [corner(gx, gy), corner(gx + 1, gy), corner(gx + 1, gy + 1), corner(gx, gy + 1)];
            const alt = (gx + gy) % 2 === 0;
            poly(ctx, pts, alt ? theme.floorA : theme.floorB);
            const c = corner(gx + 0.5, gy + 0.5);

            if (wingId === '2006-2015')
            {
                // Warm parquet wood planks & brass corner studs.
                const pA = corner(gx + 0.25, gy + 0.25);
                const pB = corner(gx + 0.75, gy + 0.75);
                line(ctx, pA.x, pA.y, pB.x, pB.y, shade(alt ? theme.floorA : theme.floorB, 0.14));
                if (alt) px(ctx, c.x, c.y, shade(theme.inlay, -0.3));
            }
            else if (wingId === '2016-2025')
            {
                // Terrazzo mineral flecks on sleek concrete tiles.
                px(ctx, c.x - 4, c.y, '#5a6673');
                px(ctx, c.x + 3, c.y - 1, alt ? '#5fd3c4' : '#7b8996');
                px(ctx, c.x, c.y + 2, '#2a313a');
            }
            else if (wingId === '2026-2035')
            {
                // Biophilic sandstone & subtle emerald moss / amethyst inlays.
                if (alt)
                {
                    px(ctx, c.x, c.y - 1, '#4ea368');
                    px(ctx, c.x - 2, c.y, '#3b7d51');
                    px(ctx, c.x + 2, c.y, '#3b7d51');
                    px(ctx, c.x, c.y + 1, '#7f6bc4');
                }
            }
            else
            {
                // 2036-2046: Cosmic obsidian marble with golden compass-star medallions.
                if (alt)
                {
                    const star = shade(theme.inlay, -0.35);
                    px(ctx, c.x, c.y - 2, star);
                    px(ctx, c.x - 3, c.y, star);
                    px(ctx, c.x + 3, c.y, star);
                    px(ctx, c.x, c.y + 2, star);
                    px(ctx, c.x, c.y, '#f0c060');
                }
            }
        }
    }

    // Era-styled perimeter floor border.
    const borderColor = shade(theme.inlay, -0.25);
    const outerLoop: Array<[Pt, Pt]> = [
        [corner(1, 1), corner(GRID - 1, 1)],
        [corner(GRID - 1, 1), corner(GRID - 1, GRID - 1)],
        [corner(GRID - 1, GRID - 1), corner(1, GRID - 1)],
        [corner(1, GRID - 1), corner(1, 1)]
    ];
    for (const [a, b] of outerLoop) line(ctx, a.x, a.y, b.x, b.y, borderColor);

    if (wingId === '2006-2015')
    {
        // Classic museum woven carpet border inner line.
        const innerLoop: Array<[Pt, Pt]> = [
            [corner(1.25, 1.25), corner(GRID - 1.25, 1.25)],
            [corner(GRID - 1.25, 1.25), corner(GRID - 1.25, GRID - 1.25)],
            [corner(GRID - 1.25, GRID - 1.25), corner(1.25, GRID - 1.25)],
            [corner(1.25, GRID - 1.25), corner(1.25, 1.25)]
        ];
        for (const [a, b] of innerLoop) line(ctx, a.x, a.y, b.x, b.y, '#8a2b34');
    }
    else if (wingId === '2036-2046')
    {
        // Golden isometric inner frame & compass points inlaid into the observatory floor.
        const mid = [corner(3.5, 3.5), corner(7.5, 3.5), corner(7.5, 7.5), corner(3.5, 7.5)];
        polyline(ctx, mid, shade(theme.inlay, -0.45));
        for (const pt of mid) { px(ctx, pt.x, pt.y, '#f0c060'); px(ctx, pt.x, pt.y - 1, '#ffe7a8'); }
    }

    // Wall-base illuminated trim strip (era-matched color!).
    line(ctx, corner(0, 0).x, corner(0, 0).y - 1, corner(GRID, 0).x, corner(GRID, 0).y - 1, theme.trimGlow);
    line(ctx, corner(0, 0).x, corner(0, 0).y - 1, corner(0, GRID).x, corner(0, GRID).y - 1, theme.trimGlow);
    // Floor outer edge.
    line(ctx, corner(GRID, 0).x, corner(GRID, 0).y, corner(GRID, GRID).x, corner(GRID, GRID).y, theme.floorEdge);
    line(ctx, corner(0, GRID).x, corner(0, GRID).y, corner(GRID, GRID).x, corner(GRID, GRID).y, theme.floorEdge);
}

export const EXIT_TILES = { from: 7.6, to: 9.8 };

export function makeRoomBackground (scene: Scene, wing: Wing): void
{
    const theme = ROOM_THEMES[wing.id];
    const accent = toCss(wing.accent);
    makeTexture(scene, `room-${wing.id}`, 640, 360, (ctx) => {
        rect(ctx, 0, 0, 640, 360, theme.backdrop);
        paintEraWalls(ctx, wing.id, theme);
        paintEraWainscotAndArchitecture(ctx, wing.id, theme);
        paintWallArt(ctx, wing.id, theme, accent);

        // Exit portal in the left wall, styled to the era.
        const { from, to } = EXIT_TILES;
        poly(ctx, [leftWall(from - 0.3, 0), leftWall(to + 0.3, 0), leftWall(to + 0.3, 58), leftWall(from - 0.3, 58)], theme.exitOuter);
        poly(ctx, [leftWall(from - 0.15, 0), leftWall(to + 0.15, 0), leftWall(to + 0.15, 55), leftWall(from - 0.15, 55)], theme.exitInner);
        poly(ctx, [leftWall(from, 0), leftWall(to, 0), leftWall(to, 46), leftWall(from, 46)], theme.exitBack);
        poly(ctx, [leftWall(from + 0.2, 0), leftWall(to - 0.2, 0), leftWall(to - 0.2, 40), leftWall(from + 0.2, 40)], theme.exitCurtain);
        for (let s = 0; s < 4; s++)
        {
            poly(ctx, [leftWall(from + 0.2, s * 4), leftWall(to - 0.2, s * 4), leftWall(to - 0.2, s * 4 + 2), leftWall(from + 0.2, s * 4 + 2)], theme.exitStep);
        }

        paintEraFloor(ctx, wing.id, theme);
    });
}
