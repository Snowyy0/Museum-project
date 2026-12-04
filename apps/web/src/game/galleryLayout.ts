export const CASE_SLOTS = [{ gx: 2, gy: 1, w: 2, d: 2 }, { gx: 6, gy: 2, w: 2, d: 2 }, { gx: 4, gy: 6, w: 2, d: 2 }];

export function galleryCount (exhibitCount: number): number
{
    return Math.max(1, Math.ceil(exhibitCount / CASE_SLOTS.length));
}

export function galleryOf (exhibitIndex: number): number
{
    return Math.floor(Math.max(0, exhibitIndex) / CASE_SLOTS.length);
}

export function galleryExhibits<T> (exhibits: readonly T[], index: number): readonly T[]
{
    return exhibits.slice(index * CASE_SLOTS.length, (index + 1) * CASE_SLOTS.length);
}
