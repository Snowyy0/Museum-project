import type { Scene } from 'phaser';
import { makeTexture, rect, px, dot, ellipse, line, greyCopy, bevel, outline, type Ctx } from './canvas';

// 24×24 original pixel illustrations, one per exhibit `art` key. Each has a faded grey twin for
// unrestored memories: `art-<key>` and `art-<key>-grey`.

export const ART_SIZE = 24;

const ART: Record<string, (ctx: Ctx) => void> = {
    hand (c) {
        rect(c, 7, 12, 10, 9, '#c9d3dc'); rect(c, 7, 20, 10, 2, '#8796a6');
        [[7, 4], [10, 2], [13, 3], [16, 5]].forEach(([x, y]) => { rect(c, x, y, 2, 10, '#dfe7ee'); rect(c, x, y + 4, 2, 1, '#8796a6'); });
        rect(c, 4, 11, 3, 2, '#dfe7ee'); rect(c, 3, 9, 2, 3, '#dfe7ee');
        rect(c, 9, 15, 6, 2, '#ff8a3d'); px(c, 11, 18, '#78f2eb'); px(c, 13, 18, '#78f2eb');
    },
    fountain (c) {
        ellipse(c, 12, 19, 9, 3, '#7a8fa6'); ellipse(c, 12, 18, 7, 2, '#3fa3e0');
        rect(c, 11, 8, 2, 10, '#9aa9b8'); rect(c, 9, 7, 6, 2, '#c3ced8');
        rect(c, 11, 3, 2, 4, '#7fd0ff'); px(c, 10, 2, '#7fd0ff'); px(c, 13, 2, '#7fd0ff'); px(c, 9, 4, '#bfe9ff'); px(c, 14, 4, '#bfe9ff');
        rect(c, 2, 2, 5, 4, '#f2e6c8'); line(c, 2, 4, 6, 3, '#c0392b');
    },
    radio (c) {
        rect(c, 4, 9, 16, 11, '#8a5a3a'); rect(c, 5, 10, 14, 9, '#b07a4f');
        ellipse(c, 9, 15, 3, 3, '#3a2a20'); ellipse(c, 9, 15, 1, 1, '#6a5040');
        rect(c, 14, 12, 4, 2, '#ffd38a'); rect(c, 14, 15, 4, 1, '#3a2a20'); rect(c, 14, 17, 4, 1, '#3a2a20');
        line(c, 16, 9, 20, 2, '#c3ced8'); px(c, 20, 2, '#ff6b6b');
        [[3, 4], [1, 6], [21, 8]].forEach(([x, y]) => { px(c, x, y, '#78f2eb'); });
    },
    solar (c) {
        rect(c, 2, 6, 20, 10, '#1d3f8f');
        for (let x = 2; x < 22; x += 5) rect(c, x, 6, 1, 10, '#8fb7ff');
        rect(c, 2, 11, 20, 1, '#8fb7ff'); rect(c, 2, 6, 20, 1, '#c8dcff');
        rect(c, 11, 16, 2, 5, '#9aa9b8'); rect(c, 7, 21, 10, 2, '#6b7a89');
        ellipse(c, 19, 3, 2, 2, '#ffd38a');
    },
    signs (c) {
        rect(c, 3, 9, 18, 6, '#3a2f4a'); rect(c, 4, 10, 6, 4, '#78f2eb'); rect(c, 14, 10, 6, 4, '#78f2eb');
        rect(c, 10, 11, 4, 1, '#3a2f4a'); px(c, 5, 11, '#e8fffd'); px(c, 15, 11, '#e8fffd');
        rect(c, 4, 18, 4, 5, '#f2c29b'); rect(c, 3, 17, 1, 3, '#f2c29b'); rect(c, 8, 16, 1, 3, '#f2c29b');
        rect(c, 15, 17, 5, 5, '#d39a72'); rect(c, 15, 15, 1, 3, '#d39a72'); rect(c, 18, 14, 1, 4, '#d39a72');
        px(c, 11, 4, '#ffd38a'); px(c, 12, 3, '#ffd38a'); px(c, 13, 4, '#ffd38a');
    },
    vial (c) {
        rect(c, 9, 3, 6, 2, '#c3ced8'); rect(c, 10, 5, 4, 3, '#e8f6ff');
        rect(c, 8, 8, 8, 12, '#e8f6ff'); rect(c, 9, 12, 6, 7, '#ff8fb1'); rect(c, 9, 12, 6, 1, '#ffd0de');
        rect(c, 8, 20, 8, 1, '#9aa9b8');
        ellipse(c, 4, 19, 2, 2, '#3a3a3a'); ellipse(c, 20, 19, 2, 2, '#3a3a3a'); line(c, 4, 19, 20, 19, '#5fd3c4'); px(c, 18, 16, '#5fd3c4');
    },
    chip (c) {
        rect(c, 6, 6, 12, 12, '#2d6a4f'); rect(c, 8, 8, 8, 8, '#1b4332');
        for (let i = 0; i < 4; i++) { rect(c, 4, 7 + i * 3, 2, 1, '#ffd38a'); rect(c, 18, 7 + i * 3, 2, 1, '#ffd38a'); rect(c, 7 + i * 3, 4, 1, 2, '#ffd38a'); rect(c, 7 + i * 3, 18, 1, 2, '#ffd38a'); }
        rect(c, 10, 10, 4, 4, '#78f2eb'); px(c, 11, 11, '#e8fffd');
        rect(c, 11, 20, 2, 3, '#4caf50'); px(c, 10, 20, '#8bd17c'); px(c, 13, 21, '#8bd17c');
    },
    bench (c) {
        rect(c, 3, 11, 18, 3, '#a0682f'); rect(c, 3, 6, 18, 3, '#b77a3d'); rect(c, 3, 9, 1, 2, '#6b4422'); rect(c, 20, 9, 1, 2, '#6b4422');
        rect(c, 4, 14, 2, 6, '#3a2a20'); rect(c, 18, 14, 2, 6, '#3a2a20');
        rect(c, 8, 9, 3, 2, '#f2e6c8'); px(c, 9, 8, '#e74c3c'); px(c, 14, 9, '#f1c40f'); px(c, 15, 9, '#8e5a2b'); px(c, 16, 10, '#8e5a2b');
        rect(c, 9, 19, 6, 3, '#6b4422'); px(c, 11, 17, '#4caf50'); px(c, 12, 16, '#4caf50'); px(c, 13, 17, '#e74c3c');
    },
    station (c) {
        rect(c, 9, 9, 6, 6, '#e8e4da'); rect(c, 10, 10, 4, 4, '#78f2eb');
        rect(c, 1, 10, 8, 4, '#1d3f8f'); rect(c, 15, 10, 8, 4, '#1d3f8f');
        for (let x = 1; x < 9; x += 2) px(c, x, 11, '#8fb7ff');
        for (let x = 15; x < 23; x += 2) px(c, x, 11, '#8fb7ff');
        rect(c, 11, 3, 2, 6, '#c3ced8'); rect(c, 11, 15, 2, 4, '#c3ced8');
        ellipse(c, 5, 20, 3, 2, '#4caf50'); px(c, 4, 19, '#3fa3e0'); px(c, 18, 3, '#fff'); px(c, 21, 6, '#fff');
    },
    archive (c) {
        rect(c, 4, 4, 16, 17, '#e8dcc0'); rect(c, 4, 4, 16, 2, '#b89c6a');
        for (let y = 8; y < 19; y += 2) { rect(c, 6, y, 6, 1, '#7a6a50'); rect(c, 14, y, 4, 1, '#3fc9d6'); }
        rect(c, 12, 6, 1, 15, '#b89c6a');
        rect(c, 18, 1, 4, 4, '#78f2eb'); px(c, 19, 2, '#e8fffd'); px(c, 2, 20, '#ffd38a');
    },
    city (c) {
        rect(c, 2, 10, 5, 12, '#4a6b8a'); rect(c, 8, 5, 6, 17, '#5d82a6'); rect(c, 15, 8, 6, 14, '#4a6b8a');
        for (let y = 7; y < 20; y += 3) { px(c, 10, y, '#ffd38a'); px(c, 12, y, '#ffd38a'); px(c, 17, y + 2, '#ffd38a'); px(c, 4, y + 3, '#ffd38a'); }
        rect(c, 8, 3, 6, 2, '#4caf50'); rect(c, 15, 6, 6, 2, '#4caf50'); rect(c, 2, 8, 5, 2, '#4caf50');
        rect(c, 0, 21, 24, 3, '#2d6a4f'); ellipse(c, 21, 19, 2, 2, '#4caf50');
    },
    probe (c) {
        ellipse(c, 12, 12, 4, 4, '#c3ced8'); ellipse(c, 12, 12, 2, 2, '#ffd38a');
        rect(c, 2, 11, 6, 2, '#9aa9b8'); rect(c, 16, 11, 6, 2, '#9aa9b8');
        line(c, 12, 8, 12, 2, '#c3ced8'); ellipse(c, 12, 2, 2, 1, '#e8e4da');
        rect(c, 14, 15, 5, 4, '#fff'); px(c, 15, 16, '#ff6b6b'); px(c, 17, 17, '#3fa3e0');
        [[3, 3], [20, 4], [5, 20], [21, 21], [1, 16]].forEach(([x, y]) => px(c, x, y, '#fff'));
    }
};

// Half-unit details added after the bevel: highlights, stitching, sparkles.
const FINE: Record<string, (c: Ctx) => void> = {
    hand (c) { for (const x of [7.5, 10.5, 13.5, 16.5]) dot(c, x, 5, '#ffffff'); dot(c, 11, 16, '#ffd0a0'); },
    fountain (c) { dot(c, 11.5, 3.5, '#ffffff'); dot(c, 8, 17.5, '#bfe9ff'); dot(c, 15, 18, '#bfe9ff'); line(c, 9, 16, 15, 16, '#7fd0ff'); },
    radio (c) { for (let x = 14.5; x < 18; x += 1) dot(c, x, 12.5, '#fff1c4'); dot(c, 8, 14, '#8a6a58'); },
    solar (c) { for (let x = 3; x < 22; x += 2.5) dot(c, x, 7, '#ffffff'); dot(c, 18.5, 2.5, '#fff7d0'); },
    signs (c) { dot(c, 5, 10.5, '#ffffff'); dot(c, 15, 10.5, '#ffffff'); dot(c, 4.5, 18.5, '#ffdcbc'); },
    vial (c) { rect(c, 9.5, 9, 0.5, 9, '#ffffff'); dot(c, 11, 14, '#ffe0ea'); dot(c, 13, 16, '#ffe0ea'); },
    chip (c) { dot(c, 10.5, 10.5, '#ffffff'); line(c, 8, 15.5, 15.5, 15.5, '#2d6a4f'); },
    bench (c) { line(c, 3.5, 7, 20.5, 7, '#d8a060'); line(c, 3.5, 12, 20.5, 12, '#c08848'); dot(c, 9.5, 8.5, '#fff7e0'); },
    station (c) { dot(c, 10.5, 10.5, '#ffffff'); for (const x of [2, 4, 6, 16, 18, 20]) dot(c, x, 12.5, '#c8dcff'); },
    archive (c) { for (let y = 8.5; y < 19; y += 2) dot(c, 18, y, '#78f2eb'); dot(c, 19, 1.5, '#ffffff'); },
    city (c) { for (let y = 7.5; y < 20; y += 3) { dot(c, 10.5, y, '#fff1c4'); dot(c, 17.5, y + 2, '#fff1c4'); } dot(c, 9, 3.5, '#8bd17c'); },
    probe (c) { dot(c, 11.5, 11.5, '#ffffff'); line(c, 2, 11.5, 7.5, 11.5, '#c3ced8'); line(c, 16.5, 11.5, 21.5, 11.5, '#c3ced8'); dot(c, 12.5, 1.5, '#ffffff'); }
};

export const ART_KEYS = Object.keys(ART);

export function makeExhibitArt (scene: Scene, key: string): void
{
    const draw = ART[key];
    makeTexture(scene, `art-${key}`, ART_SIZE, ART_SIZE, (ctx) => {
        if (draw) draw(ctx);
        else { rect(ctx, 6, 6, 12, 12, '#ffd38a'); rect(ctx, 9, 9, 6, 6, '#121016'); }
        // Depth at 2× density: light and shade on every edge, then a fine dark outline.
        bevel(ctx, 0, 0, ART_SIZE, ART_SIZE);
        outline(ctx, 0, 0, ART_SIZE, ART_SIZE, '#120c10');
        FINE[key]?.(ctx);
    });
    greyCopy(scene, `art-${key}`, `art-${key}-grey`);
}
