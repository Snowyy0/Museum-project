import type { Scene } from 'phaser';
import { WINGS, WING_IDS, type WingId } from '@musea/shared';
import { makeTexture, rect, px, poly, polyline, ellipse, arch, line, type Pt, type Ctx } from './canvas';
import { displayTextureKey, type DisplayKind } from './roomThemes';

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
    // Lobby default sconce & lamppost.
    makeTexture(scene, 'sconce', 8, 12, (c) => {
        rect(c, 3, 8, 2, 4, '#a87850'); rect(c, 1, 7, 6, 1, '#a87850');
        rect(c, 1, 1, 6, 6, '#ffd38a'); rect(c, 2, 2, 4, 4, '#fff1c4'); rect(c, 1, 0, 6, 1, '#6b4a2e'); rect(c, 0, 1, 1, 6, '#6b4a2e'); rect(c, 7, 1, 1, 6, '#6b4a2e');
    });
    makeTexture(scene, 'lamppost', 10, 46, (c) => {
        rect(c, 4, 10, 2, 32, '#2b2420'); rect(c, 3, 10, 1, 32, '#4a3f36');
        rect(c, 1, 42, 8, 4, '#2b2420'); rect(c, 2, 41, 6, 1, '#a87850');
        rect(c, 1, 1, 8, 9, '#2b2420'); rect(c, 2, 2, 6, 7, '#ffd38a'); rect(c, 3, 3, 4, 5, '#fff1c4'); rect(c, 4, 0, 2, 1, '#2b2420');
    });

    // Era-themed wall sconces.
    makeTexture(scene, 'sconce-2006-2015', 10, 14, (c) => {
        // Antique brass Edison museum sconce.
        rect(c, 4, 9, 2, 5, '#c89752'); rect(c, 2, 8, 6, 2, '#9a6d33');
        rect(c, 2, 2, 6, 6, '#ffb95c'); rect(c, 3, 3, 4, 4, '#fff0c4');
        rect(c, 1, 1, 8, 1, '#5a3623'); px(c, 4, 0, '#c89752'); px(c, 5, 0, '#c89752');
    });
    makeTexture(scene, 'sconce-2016-2025', 10, 14, (c) => {
        // Sleek contemporary matte-black track spotlight.
        rect(c, 1, 1, 8, 2, '#1f262e');
        rect(c, 3, 3, 4, 6, '#2a333d'); rect(c, 4, 3, 1, 6, '#566473');
        rect(c, 3, 9, 4, 2, '#dff7f5'); rect(c, 4, 10, 2, 2, '#5fd3c4');
    });
    makeTexture(scene, 'sconce-2026-2035', 10, 14, (c) => {
        // Bioluminescent lotus-bud conservatory lantern.
        rect(c, 4, 9, 2, 5, '#5b7857'); rect(c, 2, 8, 6, 1, '#8d9b72');
        ellipse(c, 5, 5, 3, 4, '#b48cff'); ellipse(c, 5, 5, 2, 2, '#f2e8ff');
        px(c, 2, 6, '#7bd98c'); px(c, 8, 6, '#7bd98c');
    });
    makeTexture(scene, 'sconce-2036-2046', 10, 14, (c) => {
        // Floating Art-Deco golden astrolabe starlight sconce.
        rect(c, 4, 10, 2, 4, '#c89b44');
        ellipse(c, 5, 5, 4, 4, '#f0c060'); ellipse(c, 5, 5, 2, 2, '#141c38');
        rect(c, 4, 4, 2, 2, '#fff4cc'); px(c, 5, 1, '#ffe7a8'); px(c, 5, 9, '#ffe7a8');
    });
}

function plants (scene: Scene): void
{
    // Lobby default plant & bench.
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

    // Era-themed wing plants.
    makeTexture(scene, 'plant-2006-2015', 18, 26, (c) => {
        // Warm terracotta pot with lush museum ficus tree.
        rect(c, 4, 18, 10, 8, '#9e5638'); rect(c, 3, 17, 12, 2, '#bf6d49'); rect(c, 5, 24, 8, 2, '#733c26');
        rect(c, 8, 11, 2, 7, '#5c3b24');
        ellipse(c, 9, 8, 7, 5, '#2b6134'); ellipse(c, 8, 6, 5, 4, '#3e8547');
        px(c, 6, 4, '#6cc070'); px(c, 11, 5, '#6cc070'); px(c, 5, 9, '#53a85c');
    });
    makeTexture(scene, 'plant-2016-2025', 18, 26, (c) => {
        // Minimalist matte-white architectural ceramic planter with architectural snake-plant / monstera blades.
        rect(c, 4, 16, 10, 10, '#dce2e6'); rect(c, 4, 16, 3, 10, '#f2f5f7'); rect(c, 12, 16, 2, 10, '#aeb9c2');
        rect(c, 5, 16, 8, 2, '#3a424a');
        rect(c, 8, 3, 2, 14, '#2f7a58'); rect(c, 5, 6, 2, 11, '#449e72'); rect(c, 11, 5, 2, 12, '#3a8c65');
        rect(c, 3, 10, 2, 7, '#5fd3c4'); rect(c, 13, 9, 2, 8, '#28694c');
        px(c, 9, 2, '#8de0b2'); px(c, 6, 5, '#8de0b2');
    });
    makeTexture(scene, 'plant-2026-2035', 18, 26, (c) => {
        // Sculpted sandstone planter with bioluminescent solarpunk fern & lavender blossom.
        rect(c, 3, 17, 12, 9, '#7a755f'); rect(c, 4, 16, 10, 2, '#9a947a'); rect(c, 4, 19, 10, 2, '#3d7049');
        const leaves: Array<[number, number, number, number]> = [[8, 4, 2, 13], [2, 8, 6, 3], [10, 7, 6, 3], [1, 12, 6, 3], [11, 12, 6, 3], [4, 5, 4, 3]];
        leaves.forEach(([x, y, w, h], i) => rect(c, x, y, w, h, i % 2 ? '#59bd75' : '#35854f'));
        ellipse(c, 9, 4, 3, 2, '#b48cff'); px(c, 9, 3, '#f6edff'); px(c, 3, 9, '#9ff0b8'); px(c, 15, 8, '#9ff0b8');
    });
    makeTexture(scene, 'plant-2036-2046', 18, 26, (c) => {
        // Gilded obsidian pedestal urn with cosmic golden-crystal bonsai.
        rect(c, 5, 17, 8, 9, '#192242'); rect(c, 4, 16, 10, 2, '#f0c060'); rect(c, 4, 24, 10, 2, '#c89b44');
        line(c, 9, 16, 7, 10, '#c89b44'); line(c, 7, 10, 12, 6, '#f0c060'); line(c, 8, 12, 4, 8, '#c89b44');
        ellipse(c, 12, 5, 4, 2, '#8fd6ff'); ellipse(c, 5, 7, 3, 2, '#f0c060'); ellipse(c, 9, 3, 3, 2, '#ffe7a8');
        px(c, 12, 4, '#ffffff'); px(c, 9, 2, '#ffffff');
    });
}

function isoPrism (ctx: Ctx, base: { T: Pt; R: Pt; B: Pt; L: Pt }, h: number, top: string, left: string, right: string): void
{
    const up = (p: Pt): Pt => ({ x: p.x, y: p.y - h });
    poly(ctx, [base.L, base.B, up(base.B), up(base.L)], left);
    poly(ctx, [base.B, base.R, up(base.R), up(base.B)], right);
    poly(ctx, [up(base.T), up(base.R), up(base.B), up(base.L)], top);
}

interface EraPalette {
    pedTop: string;
    pedLeft: string;
    pedRight: string;
    trim: string;
    plaque: string;
    plaqueBorder: string;
    glassTint: string;
    glassTintStrong: string;
    glassEdge: string;
    velvet: string;
    rope: string;
    frameOuter: string;
    frameInner: string;
    mat: string;
    statueTop: string;
    statueLeft: string;
    statueRight: string;
    spot: string;
}

const ERA_PALETTES: Record<WingId, EraPalette> = {
    '2006-2015': {
        pedTop: '#8a5a3a',
        pedLeft: '#6b4128',
        pedRight: '#4a2b1a',
        trim: '#d4a254',
        plaque: '#d4a254',
        plaqueBorder: '#7a5422',
        glassTint: 'rgba(255,224,170,0.11)',
        glassTintStrong: 'rgba(255,228,185,0.18)',
        glassEdge: 'rgba(255,240,210,0.72)',
        velvet: '#7a1f2b',
        rope: '#a8293a',
        frameOuter: '#c89752',
        frameInner: '#7a4e21',
        mat: '#efe2c6',
        statueTop: '#dfd5c4',
        statueLeft: '#c2b59f',
        statueRight: '#968874',
        spot: 'rgba(255,214,140,0.13)'
    },
    '2016-2025': {
        pedTop: '#a68762',
        pedLeft: '#7a8794',
        pedRight: '#57626e',
        trim: '#c9d4de',
        plaque: '#e2e8ed',
        plaqueBorder: '#57626e',
        glassTint: 'rgba(170,235,230,0.11)',
        glassTintStrong: 'rgba(180,242,238,0.18)',
        glassEdge: 'rgba(232,250,250,0.78)',
        velvet: '#2b3944',
        rope: '#5fd3c4',
        frameOuter: '#192026',
        frameInner: '#36424d',
        mat: '#ecf0f1',
        statueTop: '#cfd8df',
        statueLeft: '#9aa7b3',
        statueRight: '#6d7a87',
        spot: 'rgba(215,248,245,0.12)'
    },
    '2026-2035': {
        pedTop: '#7a755f',
        pedLeft: '#5c5846',
        pedRight: '#423f32',
        trim: '#b48cff',
        plaque: '#b6c496',
        plaqueBorder: '#3b5742',
        glassTint: 'rgba(176,155,255,0.11)',
        glassTintStrong: 'rgba(159,240,184,0.17)',
        glassEdge: 'rgba(224,215,255,0.75)',
        velvet: '#2d5c40',
        rope: '#8bd99b',
        frameOuter: '#8d9b72',
        frameInner: '#4c5c43',
        mat: '#e3ebd8',
        statueTop: '#a8a288',
        statueLeft: '#847e67',
        statueRight: '#5e5a48',
        spot: 'rgba(195,168,255,0.14)'
    },
    '2036-2046': {
        pedTop: '#29355c',
        pedLeft: '#1d2645',
        pedRight: '#12182e',
        trim: '#f0c060',
        plaque: '#f0c060',
        plaqueBorder: '#8c6924',
        glassTint: 'rgba(155,205,255,0.11)',
        glassTintStrong: 'rgba(240,192,96,0.16)',
        glassEdge: 'rgba(255,235,175,0.78)',
        velvet: '#1c2b59',
        rope: '#f0c060',
        frameOuter: '#f0c060',
        frameInner: '#243059',
        mat: '#111833',
        statueTop: '#313f6e',
        statueLeft: '#222d52',
        statueRight: '#161e38',
        spot: 'rgba(240,198,110,0.14)'
    }
};

function drawPlaque (ctx: Ctx, pal: EraPalette, dy = 0): void
{
    const { P, G } = CASE;
    const pts: Pt[] = [
        { x: 18, y: P + G + 24 + dy },
        { x: 32, y: P + G + 31 + dy },
        { x: 32, y: P + G + 36 + dy },
        { x: 18, y: P + G + 29 + dy }
    ];
    poly(ctx, pts, pal.plaque);
    polyline(ctx, pts, pal.plaqueBorder);
}

function drawStanchionRope (ctx: Ctx, postColor: string, ropeColor: string): void
{
    // Two museum stanchion posts flanking the front of a statue or painting, with draped cord.
    const drawPost = (x: number, y: number): void => {
        ellipse(ctx, x, y + 1, 3, 1, 'rgba(0,0,0,0.4)');
        rect(ctx, x - 2, y, 5, 2, postColor);
        rect(ctx, x, y - 10, 1, 10, postColor);
        rect(ctx, x - 1, y - 11, 3, 2, '#fff1d5');
    };
    drawPost(15, 76);
    drawPost(65, 76);
    // Draped velvet/gold cord dipping gracefully across the front.
    const cord: Pt[] = [
        { x: 16, y: 67 },
        { x: 26, y: 74 },
        { x: 40, y: 78 },
        { x: 54, y: 74 },
        { x: 64, y: 67 }
    ];
    polyline(ctx, cord, ropeColor, false);
    polyline(ctx, cord.map((p) => ({ x: p.x, y: p.y + 1 })), 'rgba(0,0,0,0.35)', false);
}

function buildShowcase (scene: Scene, wingId: WingId, pal: EraPalette): void
{
    const { W, P, G, H } = CASE;
    const base = { T: { x: 40, y: P + G + 3 }, R: { x: 74, y: P + G + 20 }, B: { x: 40, y: P + G + 37 }, L: { x: 6, y: P + G + 20 } };
    const g = { T: { x: 40, y: G + 6 }, R: { x: 68, y: G + 20 }, B: { x: 40, y: G + 34 }, L: { x: 12, y: G + 20 } };
    const up = (p: Pt): Pt => ({ x: p.x, y: p.y - G });

    makeTexture(scene, displayTextureKey(wingId, 'showcase', 'back'), W, H, (ctx) => {
        isoPrism(ctx, base, P, pal.pedTop, pal.pedLeft, pal.pedRight);
        polyline(ctx, [{ x: 40, y: G + 3 }, { x: 74, y: G + 20 }, { x: 40, y: G + 37 }, { x: 6, y: G + 20 }], pal.trim);
        drawPlaque(ctx, pal);
        // Velvet / era interior display cushion inside the glass vitrine.
        poly(ctx, [g.T, g.R, g.B, g.L], pal.velvet);
        polyline(ctx, [g.T, g.R, g.B, g.L], pal.trim);
        // Rear glass faces.
        poly(ctx, [g.L, g.T, up(g.T), up(g.L)], pal.glassTint);
        poly(ctx, [g.T, g.R, up(g.R), up(g.T)], pal.glassTintStrong);
        line(ctx, g.T.x, g.T.y, g.T.x, g.T.y - G, pal.glassEdge);
        if (wingId === '2036-2046')
        {
            // Golden starlight emitter dot on cushion.
            ellipse(ctx, 40, G + 20, 8, 4, 'rgba(240,192,96,0.28)');
            px(ctx, 40, G + 20, '#ffe7a8');
        }
    });

    makeTexture(scene, displayTextureKey(wingId, 'showcase', 'front'), W, H, (ctx) => {
        poly(ctx, [g.L, g.B, up(g.B), up(g.L)], pal.glassTint);
        poly(ctx, [g.B, g.R, up(g.R), up(g.B)], pal.glassTintStrong);
        poly(ctx, [up(g.T), up(g.R), up(g.B), up(g.L)], pal.glassTintStrong);
        const capColor = wingId === '2006-2015' || wingId === '2036-2046' ? pal.trim : pal.glassEdge;
        polyline(ctx, [up(g.T), up(g.R), up(g.B), up(g.L)], capColor);
        line(ctx, g.L.x, g.L.y, g.L.x, g.L.y - G, pal.glassEdge);
        line(ctx, g.R.x, g.R.y, g.R.x, g.R.y - G, pal.glassEdge);
        line(ctx, g.B.x, g.B.y, g.B.x, g.B.y - G, 'rgba(255,255,255,0.85)');
        line(ctx, g.L.x, g.L.y, g.B.x, g.B.y, pal.glassEdge);
        line(ctx, g.B.x, g.B.y, g.R.x, g.R.y, pal.glassEdge);
    });

    makeTexture(scene, displayTextureKey(wingId, 'showcase', 'glint'), W, H, (ctx) => {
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

function buildPainting (scene: Scene, wingId: WingId, pal: EraPalette): void
{
    const { W, H } = CASE;
    const base = { T: { x: 40, y: 63 }, R: { x: 68, y: 76 }, B: { x: 40, y: 89 }, L: { x: 12, y: 76 } };

    makeTexture(scene, displayTextureKey(wingId, 'painting', 'back'), W, H, (ctx) => {
        // Low isometric museum gallery plinth under the easel/stele.
        isoPrism(ctx, base, 6, pal.pedTop, pal.pedLeft, pal.pedRight);
        polyline(ctx, [{ x: 40, y: 57 }, { x: 68, y: 70 }, { x: 40, y: 83 }, { x: 12, y: 70 }], pal.trim);

        if (wingId === '2006-2015')
        {
            // Classic dark mahogany museum easel + ornate gilded painting frame + brass picture light.
            line(ctx, 27, 56, 21, 71, '#4a2b1a'); line(ctx, 28, 56, 22, 71, '#6b4128');
            line(ctx, 53, 56, 59, 71, '#4a2b1a'); line(ctx, 52, 56, 58, 71, '#6b4128');
            rect(ctx, 39, 14, 2, 55, '#4a2b1a');
            // Easel ledge.
            rect(ctx, 20, 56, 40, 3, '#6b4128'); rect(ctx, 20, 56, 40, 1, '#c89752');
            // Ornate gilded double-stepped museum frame centered around (40, 38).
            rect(ctx, 21, 19, 38, 38, '#7a4e21');
            rect(ctx, 22, 20, 36, 36, pal.frameOuter);
            rect(ctx, 24, 22, 32, 32, '#f6d884');
            rect(ctx, 25, 23, 30, 30, pal.frameInner);
            rect(ctx, 26, 24, 28, 28, pal.mat);
            // Ornate corner flourishes.
            for (const [cx, cy] of [[22, 20], [56, 20], [22, 54], [56, 54]]) rect(ctx, cx, cy, 2, 2, '#fff1c4');
            // Brass gallery picture light arching over top.
            rect(ctx, 39, 12, 2, 7, '#c89752');
            rect(ctx, 31, 11, 18, 3, '#c89752');
            rect(ctx, 33, 13, 14, 2, '#fff1c4');
            poly(ctx, [{ x: 33, y: 15 }, { x: 47, y: 15 }, { x: 54, y: 26 }, { x: 26, y: 26 }], pal.spot);
        }
        else if (wingId === '2016-2025')
        {
            // Contemporary minimalist floating gallery wall-partition & matte-black museum frame.
            rect(ctx, 24, 61, 4, 10, '#46525e'); rect(ctx, 52, 61, 4, 10, '#46525e');
            rect(ctx, 18, 16, 44, 46, '#d9e0e5');
            rect(ctx, 18, 16, 44, 2, '#f2f6f8');
            rect(ctx, 60, 16, 2, 46, '#9aa6b2');
            // Shadow gap & slim matte-black frame.
            rect(ctx, 25, 23, 32, 32, 'rgba(0,0,0,0.22)');
            rect(ctx, 23, 21, 34, 34, pal.frameOuter);
            rect(ctx, 25, 23, 30, 30, pal.mat);
            // Minimalist gallery label card next to the canvas.
            rect(ctx, 56, 47, 4, 5, '#ffffff');
            px(ctx, 57, 48, '#36424d'); px(ctx, 57, 50, '#5fd3c4');
            // Track light bar on top.
            rect(ctx, 28, 12, 24, 2, '#192026');
            rect(ctx, 35, 14, 10, 2, '#dff7f5');
        }
        else if (wingId === '2026-2035')
        {
            // Solarpunk carved sandstone & bamboo conservatory frame.
            rect(ctx, 25, 58, 4, 13, '#5c5846'); rect(ctx, 51, 58, 4, 13, '#5c5846');
            rect(ctx, 21, 19, 38, 39, '#5c5846');
            rect(ctx, 22, 20, 36, 37, pal.frameOuter);
            rect(ctx, 25, 23, 30, 30, pal.frameInner);
            rect(ctx, 26, 24, 28, 28, pal.mat);
            // Tiny emerald vine & lavender bloom accent on frame corners.
            rect(ctx, 21, 20, 3, 7, '#4ca866'); rect(ctx, 56, 46, 3, 8, '#4ca866');
            px(ctx, 22, 21, '#b48cff'); px(ctx, 57, 52, '#b48cff');
            ellipse(ctx, 40, 16, 6, 2, '#b48cff'); ellipse(ctx, 40, 16, 3, 1, '#f4ecff');
        }
        else
        {
            // 2036-2046: Monumental Art-Deco obsidian-and-gold celestial stele frame.
            rect(ctx, 26, 60, 28, 11, '#12182e'); rect(ctx, 26, 60, 28, 2, '#f0c060');
            rect(ctx, 19, 17, 42, 44, '#12182e');
            rect(ctx, 20, 18, 40, 42, '#1d2645');
            // Stepped Art-Deco champagne-gold border.
            rect(ctx, 22, 20, 36, 36, pal.frameOuter);
            rect(ctx, 24, 22, 32, 32, '#141c38');
            rect(ctx, 26, 24, 28, 28, pal.mat);
            // Stepped golden Art-Deco crown finial & corner chevrons.
            rect(ctx, 32, 14, 16, 3, '#c89b44');
            rect(ctx, 36, 11, 8, 3, '#f0c060');
            rect(ctx, 39, 9, 2, 2, '#ffe7a8');
            for (const [cx, cy] of [[21, 19], [57, 19], [21, 55], [57, 55]]) rect(ctx, cx, cy, 2, 2, '#ffe7a8');
            poly(ctx, [{ x: 34, y: 14 }, { x: 46, y: 14 }, { x: 54, y: 26 }, { x: 26, y: 26 }], pal.spot);
        }

        // Crisp museum caption plate centered on the lower base.
        rect(ctx, 33, 62, 14, 5, pal.plaque);
        rect(ctx, 34, 63, 12, 3, pal.plaqueBorder);
        rect(ctx, 35, 64, 10, 1, '#fff5e0');
    });

    makeTexture(scene, displayTextureKey(wingId, 'painting', 'front'), W, H, (ctx) => {
        // Subtle museum rope barrier in front of the framed painting + faint varnish highlight.
        drawStanchionRope(ctx, pal.trim, pal.rope);
        line(ctx, 28, 27, 34, 27, 'rgba(255,255,255,0.28)');
        line(ctx, 28, 27, 28, 33, 'rgba(255,255,255,0.22)');
    });
}

function buildStatue (scene: Scene, wingId: WingId, pal: EraPalette): void
{
    const { W, H } = CASE;
    // Stepped classical/era museum pedestal — open-air, NO glass enclosure!
    const foot = { T: { x: 40, y: 61 }, R: { x: 68, y: 75 }, B: { x: 40, y: 89 }, L: { x: 12, y: 75 } };
    const shaft = { T: { x: 40, y: 58 }, R: { x: 60, y: 68 }, B: { x: 40, y: 78 }, L: { x: 20, y: 68 } };
    const crown = { T: { x: 40, y: 42 }, R: { x: 64, y: 54 }, B: { x: 40, y: 66 }, L: { x: 16, y: 54 } };

    makeTexture(scene, displayTextureKey(wingId, 'statue', 'back'), W, H, (ctx) => {
        // Soft overhead museum gallery spotlight beam.
        poly(ctx, [{ x: 31, y: 2 }, { x: 49, y: 2 }, { x: 62, y: 54 }, { x: 18, y: 54 }], pal.spot);

        // Stepped museum sculpture pedestal.
        isoPrism(ctx, foot, 6, pal.statueTop, pal.statueLeft, pal.statueRight);
        isoPrism(ctx, shaft, 18, pal.statueTop, pal.statueLeft, pal.statueRight);
        isoPrism(ctx, crown, 4, pal.statueTop, pal.statueLeft, pal.statueRight);
        polyline(ctx, [{ x: 40, y: 38 }, { x: 64, y: 50 }, { x: 40, y: 62 }, { x: 16, y: 50 }], pal.trim);

        // Era-specific sculpted plinth flourishes.
        if (wingId === '2006-2015')
        {
            // Classical fluted vertical grooves & brass band.
            for (const x of [26, 31, 36]) line(ctx, x, 54, x, 68, '#a69882');
            for (const x of [44, 49, 54]) line(ctx, x, 54, x, 68, '#7a6e5c');
        }
        else if (wingId === '2026-2035')
        {
            // Mossy living sandstone veins & blossoms on the pedestal.
            rect(ctx, 21, 56, 4, 3, '#4ca866'); rect(ctx, 23, 59, 3, 4, '#367d4b');
            rect(ctx, 54, 54, 5, 3, '#4ca866'); px(ctx, 22, 57, '#b48cff'); px(ctx, 56, 55, '#9ff0b8');
        }
        else if (wingId === '2036-2046')
        {
            // Golden Art-Deco star emblem on plinth face.
            line(ctx, 40, 56, 40, 68, '#f0c060');
            px(ctx, 30, 62, '#ffe7a8'); px(ctx, 50, 62, '#f0c060');
        }

        // Brass/era identification plaque mounted on front-left of the plinth.
        const pl: Pt[] = [{ x: 24, y: 61 }, { x: 36, y: 67 }, { x: 36, y: 72 }, { x: 24, y: 66 }];
        poly(ctx, pl, pal.plaque);
        polyline(ctx, pl, pal.plaqueBorder);

        // Grounded sculpture contact shadow on the pedestal crown.
        ellipse(ctx, 40, 52, 13, 5, 'rgba(10,6,14,0.38)');
        ellipse(ctx, 40, 52, 9, 3, 'rgba(10,6,14,0.28)');
    });

    makeTexture(scene, displayTextureKey(wingId, 'statue', 'front'), W, H, (ctx) => {
        // Velvet / era museum stanchions and draped rope around the statue base.
        drawStanchionRope(ctx, pal.trim, pal.rope);
    });
}

function buildBellJar (scene: Scene, wingId: WingId, pal: EraPalette): void
{
    const { W, P, G, H } = CASE;
    const base = { T: { x: 40, y: P + G + 4 }, R: { x: 72, y: P + G + 20 }, B: { x: 40, y: P + G + 36 }, L: { x: 8, y: P + G + 20 } };

    makeTexture(scene, displayTextureKey(wingId, 'bell-jar', 'back'), W, H, (ctx) => {
        isoPrism(ctx, base, P, pal.pedTop, pal.pedLeft, pal.pedRight);
        polyline(ctx, [{ x: 40, y: G + 4 }, { x: 72, y: G + 20 }, { x: 40, y: G + 36 }, { x: 8, y: G + 20 }], pal.trim);
        drawPlaque(ctx, pal);

        // Circular scientific / botanical cloche base ring.
        ellipse(ctx, 40, 59, 25, 10, pal.trim);
        ellipse(ctx, 40, 58, 22, 8, wingId === '2026-2035' ? '#2c5439' : pal.velvet);
        if (wingId === '2026-2035')
        {
            // Tiny moss cushion inside the bio-terrarium bell-jar!
            ellipse(ctx, 35, 57, 7, 3, '#4ca866');
            ellipse(ctx, 46, 58, 6, 2, '#62c47c');
            px(ctx, 33, 56, '#b48cff'); px(ctx, 47, 57, '#ffe08a');
        }
        // Rear curved glass dome.
        arch(ctx, 40, 14, 22, 58, pal.glassTint);
    });

    makeTexture(scene, displayTextureKey(wingId, 'bell-jar', 'front'), W, H, (ctx) => {
        // Front translucent curved glass cloche dome + glass finial knob at apex.
        arch(ctx, 40, 14, 22, 58, pal.glassTintStrong);
        // Rim outline along the dome curve.
        for (let deg = 0; deg <= 180; deg += 4)
        {
            const rad = (deg * Math.PI) / 180;
            const x = Math.round(40 + Math.cos(rad) * 22);
            const y = Math.round(36 - Math.sin(rad) * 22);
            px(ctx, x, y, pal.glassEdge);
        }
        line(ctx, 18, 36, 18, 57, pal.glassEdge);
        line(ctx, 62, 36, 62, 57, pal.glassEdge);
        // Lower curved glass lip.
        for (let deg = 0; deg <= 180; deg += 5)
        {
            const rad = (deg * Math.PI) / 180;
            const x = Math.round(40 + Math.cos(rad) * 22);
            const y = Math.round(58 + Math.sin(rad) * 8);
            px(ctx, x, y, pal.glassEdge);
        }
        // Glass finial knob at top of cloche.
        ellipse(ctx, 40, 12, 3, 2, pal.glassEdge);
        px(ctx, 39, 11, '#ffffff');
    });

    makeTexture(scene, displayTextureKey(wingId, 'bell-jar', 'glint'), W, H, (ctx) => {
        // Curved specular reflection along left side of dome.
        for (let y = 21; y <= 50; y++)
        {
            const dy = Math.max(0, 36 - y);
            const dx = Math.round(Math.sqrt(Math.max(0, 18 * 18 - dy * dy)));
            rect(ctx, 40 - dx, y, 2, 1, 'rgba(255,255,255,0.52)');
        }
    });
}

function buildOrrery (scene: Scene, wingId: WingId, pal: EraPalette): void
{
    const { W, P, G, H } = CASE;
    const base = { T: { x: 40, y: P + G + 4 }, R: { x: 70, y: P + G + 20 }, B: { x: 40, y: P + G + 36 }, L: { x: 10, y: P + G + 20 } };

    makeTexture(scene, displayTextureKey(wingId, 'orrery', 'back'), W, H, (ctx) => {
        isoPrism(ctx, base, P, pal.pedTop, pal.pedLeft, pal.pedRight);
        polyline(ctx, [{ x: 40, y: G + 4 }, { x: 70, y: G + 20 }, { x: 40, y: G + 36 }, { x: 10, y: G + 20 }], pal.trim);
        drawPlaque(ctx, pal);

        // Luminous circular orbital emitter basin on top of pedestal.
        ellipse(ctx, 40, 58, 20, 8, pal.trim);
        ellipse(ctx, 40, 58, 16, 6, '#13242b');
        ellipse(ctx, 40, 58, 11, 4, 'rgba(180,140,255,0.45)');
        // Soft vertical projection light column.
        poly(ctx, [{ x: 25, y: 18 }, { x: 55, y: 18 }, { x: 52, y: 58 }, { x: 28, y: 58 }], pal.spot);

        // Rear half of concentric armillary / orbital rings.
        for (let deg = 180; deg <= 360; deg += 4)
        {
            const rad = (deg * Math.PI) / 180;
            const x1 = Math.round(40 + Math.cos(rad) * 24);
            const y1 = Math.round(40 + Math.sin(rad) * 11 - Math.cos(rad) * 4);
            px(ctx, x1, y1, pal.trim);
            const x2 = Math.round(40 + Math.cos(rad) * 19);
            const y2 = Math.round(39 + Math.sin(rad) * 17);
            px(ctx, x2, y2, '#9ff0b8');
        }
        // Brass vertical axis & tiny stars.
        line(ctx, 40, 56, 40, 14, 'rgba(210,185,255,0.35)');
        px(ctx, 22, 25, '#ffe7a8'); px(ctx, 57, 29, '#9ff0b8'); px(ctx, 28, 19, '#b48cff');
    });

    makeTexture(scene, displayTextureKey(wingId, 'orrery', 'front'), W, H, (ctx) => {
        // Front half of tilted orbital ring wrapping cleanly IN FRONT of the exhibit!
        for (let deg = 0; deg <= 180; deg += 4)
        {
            const rad = (deg * Math.PI) / 180;
            const x1 = Math.round(40 + Math.cos(rad) * 24);
            const y1 = Math.round(40 + Math.sin(rad) * 11 - Math.cos(rad) * 4);
            px(ctx, x1, y1, '#f0d698');
        }
        // Two tiny orbiting moon/satellite nodes on the front arc.
        ellipse(ctx, 24, 48, 2, 2, '#9ff0b8');
        ellipse(ctx, 56, 43, 2, 2, '#b48cff');
        px(ctx, 56, 42, '#ffffff');
    });
}

/** Display cases, paintings, statues, bell-jars and orreries for every era wing. */
function cases (scene: Scene): void
{
    // Legacy default case keys (retained for backwards safety).
    const { W, P, G, H } = CASE;
    const base = { T: { x: 40, y: P + G + 3 }, R: { x: 74, y: P + G + 20 }, B: { x: 40, y: P + G + 37 }, L: { x: 6, y: P + G + 20 } };
    const g = { T: { x: 40, y: G + 6 }, R: { x: 68, y: G + 20 }, B: { x: 40, y: G + 34 }, L: { x: 12, y: G + 20 } };
    const up = (p: Pt): Pt => ({ x: p.x, y: p.y - G });
    makeTexture(scene, 'case-back', W, H, (ctx) => {
        isoPrism(ctx, base, P, '#8a5a3a', '#6b4128', '#4e2e1c');
        polyline(ctx, [{ x: 40, y: G + 3 }, { x: 74, y: G + 20 }, { x: 40, y: G + 37 }, { x: 6, y: G + 20 }], '#c99a5a');
        poly(ctx, [g.L, g.T, up(g.T), up(g.L)], 'rgba(150,220,255,0.10)');
        poly(ctx, [g.T, g.R, up(g.R), up(g.T)], 'rgba(150,220,255,0.14)');
    });
    makeTexture(scene, 'case-front', W, H, (ctx) => {
        poly(ctx, [g.L, g.B, up(g.B), up(g.L)], 'rgba(160,230,255,0.13)');
        poly(ctx, [g.B, g.R, up(g.R), up(g.B)], 'rgba(160,230,255,0.18)');
        polyline(ctx, [up(g.T), up(g.R), up(g.B), up(g.L)], 'rgba(230,250,255,0.75)');
    });
    makeTexture(scene, 'case-glint', W, H, (ctx) => {
        poly(ctx, [{ x: 18, y: G + 23 }, { x: 21, y: G + 25 }, { x: 21, y: G + 1 }, { x: 18, y: G - 1 }], 'rgba(255,255,255,0.5)');
    });

    // Era-specific museum display styles for all four wings.
    const kinds: readonly DisplayKind[] = ['showcase', 'painting', 'statue', 'bell-jar', 'orrery'];
    for (const wingId of WING_IDS)
    {
        const pal = ERA_PALETTES[wingId];
        for (const kind of kinds)
        {
            if (kind === 'showcase') buildShowcase(scene, wingId, pal);
            else if (kind === 'painting') buildPainting(scene, wingId, pal);
            else if (kind === 'statue') buildStatue(scene, wingId, pal);
            else if (kind === 'bell-jar') buildBellJar(scene, wingId, pal);
            else buildOrrery(scene, wingId, pal);
        }
    }
}

function isoBench (scene: Scene): void
{
    const base = { T: { x: 40, y: 20 }, R: { x: 58, y: 29 }, B: { x: 20, y: 44 }, L: { x: 2, y: 35 } };
    const h = 10;
    // Default bench + era-styled isometric gallery benches.
    makeTexture(scene, 'iso-bench', 60, 44, (ctx) => {
        isoPrism(ctx, base, h, '#7a1f2b', '#5a1520', '#3f0f17');
        line(ctx, base.T.x, base.T.y - h, base.L.x, base.L.y - h, '#a87850');
    });
    makeTexture(scene, 'iso-bench-2006-2015', 60, 44, (ctx) => {
        // Tufted crimson-velvet & mahogany bench.
        isoPrism(ctx, base, h, '#872230', '#611822', '#471018');
        line(ctx, base.T.x, base.T.y - h, base.L.x, base.L.y - h, '#d4a254');
        px(ctx, 30, 22, '#5a1520'); px(ctx, 20, 27, '#5a1520'); px(ctx, 40, 22, '#a83c4a');
    });
    makeTexture(scene, 'iso-bench-2016-2025', 60, 44, (ctx) => {
        // Minimalist Scandinavian pale-oak & charcoal museum bench.
        isoPrism(ctx, base, h, '#3d4752', '#a88760', '#7d6244');
        line(ctx, base.T.x, base.T.y - h, base.L.x, base.L.y - h, '#5fd3c4');
    });
    makeTexture(scene, 'iso-bench-2026-2035', 60, 44, (ctx) => {
        // Organic curved living-wood & emerald-moss conservatory bench.
        isoPrism(ctx, base, h, '#3b734c', '#6e6550', '#4f4839');
        line(ctx, base.T.x, base.T.y - h, base.L.x, base.L.y - h, '#9ff0b8');
        px(ctx, 28, 22, '#b48cff'); px(ctx, 38, 19, '#9ff0b8');
    });
    makeTexture(scene, 'iso-bench-2036-2046', 60, 44, (ctx) => {
        // Fluted obsidian-marble & royal-sapphire/gold Art-Deco bench.
        isoPrism(ctx, base, h, '#243566', '#192242', '#10162d');
        line(ctx, base.T.x, base.T.y - h, base.L.x, base.L.y - h, '#f0c060');
        line(ctx, base.L.x, base.L.y - 2, base.B.x, base.B.y - 2, '#c89b44');
    });
}

function terminal (scene: Scene): void
{
    // Default terminal & projector.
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

    // Era-themed year terminals.
    makeTexture(scene, 'terminal-2006-2015', 22, 40, (c) => {
        rect(c, 3, 18, 16, 22, '#4a2b1a'); rect(c, 3, 18, 16, 2, '#c89752');
        rect(c, 1, 2, 20, 16, '#6b4128'); rect(c, 3, 4, 16, 11, '#102030');
        for (let y = 5; y < 14; y += 2) rect(c, 4, y, 7 + ((y * 5) % 7), 1, '#ffd38a');
        for (let x = 4; x < 18; x += 3) { rect(c, x, 25, 2, 1, '#d4a254'); rect(c, x, 28, 2, 1, '#efe2c6'); }
    });
    makeTexture(scene, 'terminal-2016-2025', 22, 40, (c) => {
        // Sleek brushed-aluminum museum tablet kiosk.
        rect(c, 8, 18, 6, 20, '#8d9aa6'); rect(c, 9, 18, 2, 20, '#c8d3de');
        rect(c, 4, 37, 14, 3, '#5c6873');
        rect(c, 1, 3, 20, 15, '#192026'); rect(c, 2, 4, 18, 13, '#0e2830');
        for (let y = 6; y < 15; y += 2) rect(c, 4, y, 6 + ((y * 3) % 9), 1, '#5fd3c4');
        px(c, 18, 15, '#ffffff');
    });
    makeTexture(scene, 'terminal-2026-2035', 22, 40, (c) => {
        // Organic sandstone & bio-glass conservatory console.
        rect(c, 4, 18, 14, 22, '#69644f'); rect(c, 5, 19, 12, 3, '#4ca866');
        rect(c, 1, 2, 20, 16, '#8d9b72'); rect(c, 3, 4, 16, 12, '#0e2422');
        for (let y = 6; y < 14; y += 2) rect(c, 4, y, 7 + ((y * 5) % 7), 1, y % 4 === 2 ? '#b48cff' : '#9ff0b8');
        px(c, 6, 27, '#b48cff'); px(c, 14, 31, '#9ff0b8');
    });
    makeTexture(scene, 'terminal-2036-2046', 22, 40, (c) => {
        // Obsidian-and-gold celestial observatory astrolabe console.
        rect(c, 5, 18, 12, 22, '#161e38'); rect(c, 4, 18, 14, 2, '#f0c060'); rect(c, 4, 38, 14, 2, '#c89b44');
        rect(c, 1, 2, 20, 16, '#f0c060'); rect(c, 2, 3, 18, 14, '#091026');
        ellipse(c, 11, 10, 5, 4, '#243566'); ellipse(c, 11, 10, 2, 2, '#ffe7a8');
        px(c, 5, 6, '#8fd6ff'); px(c, 17, 13, '#f0c060');
    });

    // Era-tinted MUSEA projector pads.
    for (const wingId of WING_IDS)
    {
        const pal = ERA_PALETTES[wingId];
        makeTexture(scene, `projector-${wingId}`, 22, 10, (c) => {
            ellipse(c, 11, 5, 10, 4, pal.pedRight);
            ellipse(c, 11, 4, 8, 3, pal.trim);
            ellipse(c, 11, 4, 5, 2, '#78f2eb');
            ellipse(c, 11, 4, 2, 1, '#e8fffd');
        });
    }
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

export const PROP_STEPS: Array<(scene: Scene) => void> = [glow, particles, keycap, lamps, plants, cases, isoBench, terminal, retroPc, emblems];
