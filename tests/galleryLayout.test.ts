import { expect, it } from 'vitest';
import { CASE_SLOTS, galleryCount, galleryExhibits, galleryOf } from '../apps/web/src/game/galleryLayout';

it.each([0, 3, 6, 8, 10, 15])('places all %i exhibits in reachable galleries', (size) => {
    const exhibits = Array.from({ length: size }, (_, i) => i + 1);
    const galleries = Array.from({ length: galleryCount(size) }, (_, index) => galleryExhibits(exhibits, index));
    expect(galleries.flat()).toEqual(exhibits);
    for (const [index, exhibit] of exhibits.entries()) expect(galleries[galleryOf(index)]).toContain(exhibit);
    for (const [index, a] of CASE_SLOTS.entries())
    {
        const approach = { x: a.gx + 1, y: a.gy + a.d + 0.55 };
        for (const b of CASE_SLOTS.slice(index + 1))
        {
            expect(a.gx + a.w + 0.44 < b.gx || a.gy + a.d + 0.44 < b.gy
                || b.gx + b.w + 0.44 < a.gx || b.gy + b.d + 0.44 < a.gy).toBe(true);
        }
        for (const b of CASE_SLOTS)
            expect(approach.x > b.gx + b.w + 0.22 || approach.x < b.gx - 0.22
                || approach.y > b.gy + b.d + 0.22 || approach.y < b.gy - 0.22).toBe(true);
    }
});
