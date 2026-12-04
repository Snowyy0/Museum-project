// Shared museum rules. Keep the year-to-wing rule here and nowhere else.

export const ROOM_KEYS = ['vivant', 'climat', 'esprit', 'cosmos', 'societe', 'hasards', 'temporaire'] as const;
export type RoomKey = (typeof ROOM_KEYS)[number];

export const ROOM_LABELS: Record<RoomKey, string> = {
    vivant: 'Vivant & Santé',
    climat: 'Climat & Énergie',
    esprit: 'Esprit & IA',
    cosmos: 'Cosmos & Explorations',
    societe: 'Société & Solidarités',
    hasards: 'Galerie des Hasards heureux',
    temporaire: 'Exposition temporaire'
};

export const FIRST_YEAR = 2006;
export const LAST_YEAR = 2046;

export interface Wing {
    id: WingId;
    from: number;
    to: number;
    title: string;
    question: string;
    /** Door accent used by the scenery. Never the only carrier of meaning. */
    accent: number;
}

export const WING_IDS = ['2006-2015', '2016-2025', '2026-2035', '2036-2046'] as const;
export type WingId = (typeof WING_IDS)[number];

export const WINGS: readonly Wing[] = [
    {
        id: '2006-2015', from: 2006, to: 2015, title: 'Le monde connecté', accent: 0xffd38a,
        question: 'Qu’est-ce qui est devenu possible quand on a commencé à fabriquer ensemble, à distance ?'
    },
    {
        id: '2016-2025', from: 2016, to: 2025, title: 'La décennie de l’accélération', accent: 0x5fd3c4,
        question: 'Qui en a profité quand une découverte est entrée dans la vie de tous les jours ?'
    },
    {
        id: '2026-2035', from: 2026, to: 2035, title: 'Humains et nouvelles frontières', accent: 0xb48cff,
        question: 'Quels outils imaginés pourraient nous aider à prendre soin les uns des autres et de ce qui nous entoure ?'
    },
    {
        id: '2036-2046', from: 2036, to: 2046, title: 'Vers de nouveaux horizons', accent: 0xf0c060,
        question: 'Qu’est-ce qu’une génération future choisirait de préserver ?'
    }
];

/** Inclusive ranges. Returns null outside 2006–2046 or for non-integers. */
export function wingForYear (year: number): Wing | null
{
    if (!Number.isInteger(year)) return null;
    return WINGS.find((w) => year >= w.from && year <= w.to) ?? null;
}

export function getWing (id: string): Wing | null
{
    return WINGS.find((w) => w.id === id) ?? null;
}

export function isWingId (id: string): id is WingId
{
    return (WING_IDS as readonly string[]).includes(id);
}

export const FICTION_LABEL = 'Souvenir imaginé';

export interface Exhibit {
    id: string;
    title: string;
    room: RoomKey;
    year: number;
    summary: string;
    longText: string;
    /** Local image path. Absent while the illustration is drawn procedurally from `art`. */
    image?: string;
    /** Key of the original procedural pixel illustration. */
    art: string;
    tags: string[];
    credits?: string;
}

export interface Tour {
    id: string;
    title: string;
    description: string;
    /** Explicit stop order. Editing the catalogue order never changes the route. */
    stops: string[];
}

export class ContentError extends Error {}

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isRecord (value: unknown): value is Record<string, unknown>
{
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function str (o: Record<string, unknown>, key: string, where: string, optional = false): string | undefined
{
    const v = o[key];
    if (v === undefined && optional) return undefined;
    if (typeof v !== 'string' || v.trim() === '') throw new ContentError(`${where}: « ${key} » doit être un texte non vide`);
    return v;
}

export function parseExhibit (value: unknown, index = 0): Exhibit
{
    const where = `exhibit[${index}]`;
    if (!isRecord(value)) throw new ContentError(`${where}: objet attendu`);
    const id = str(value, 'id', where)!;
    if (!ID_PATTERN.test(id)) throw new ContentError(`${where}: identifiant « ${id} » invalide`);
    const room = str(value, 'room', where)!;
    if (!(ROOM_KEYS as readonly string[]).includes(room)) throw new ContentError(`${id}: salle « ${room} » inconnue`);
    const year = value.year;
    if (typeof year !== 'number' || !Number.isInteger(year) || year < FIRST_YEAR || year > LAST_YEAR)
    {
        throw new ContentError(`${id}: année hors de ${FIRST_YEAR}–${LAST_YEAR}`);
    }
    const image = str(value, 'image', id, true);
    if (image !== undefined && (!image.startsWith('/') || image.startsWith('//') || image.includes('\\'))) throw new ContentError(`${id}: l’image doit être un chemin local`);
    const tags = value.tags;
    if (!Array.isArray(tags) || tags.length === 0 || !tags.every((t) => typeof t === 'string' && t !== ''))
    {
        throw new ContentError(`${id}: au moins un mot-clé attendu`);
    }
    return {
        id,
        title: str(value, 'title', id)!,
        room: room as RoomKey,
        year,
        summary: str(value, 'summary', id)!,
        longText: str(value, 'longText', id)!,
        image,
        art: str(value, 'art', id)!,
        tags: tags as string[],
        credits: str(value, 'credits', id, true)
    };
}

export interface Catalogue {
    exhibits: readonly Exhibit[];
    tours: readonly Tour[];
    byId: ReadonlyMap<string, Exhibit>;
}

export function buildCatalogue (rawExhibits: unknown, rawTours: unknown): Catalogue
{
    if (!Array.isArray(rawExhibits)) throw new ContentError('exhibits: tableau attendu');
    const exhibits = rawExhibits.map((e, i) => parseExhibit(e, i));
    const byId = new Map<string, Exhibit>();
    for (const e of exhibits)
    {
        if (byId.has(e.id)) throw new ContentError(`identifiant en double : ${e.id}`);
        byId.set(e.id, e);
    }
    if (!Array.isArray(rawTours)) throw new ContentError('tours: tableau attendu');
    const tours = rawTours.map((t, i): Tour => {
        const where = `tour[${i}]`;
        if (!isRecord(t)) throw new ContentError(`${where}: objet attendu`);
        const stops = t.stops;
        if (!Array.isArray(stops) || stops.length === 0) throw new ContentError(`${where}: étapes manquantes`);
        for (const s of stops)
        {
            if (typeof s !== 'string' || !byId.has(s)) throw new ContentError(`${where}: étape inconnue « ${String(s)} »`);
        }
        return { id: str(t, 'id', where)!, title: str(t, 'title', where)!, description: str(t, 'description', where)!, stops: stops as string[] };
    });
    return { exhibits, tours, byId };
}

export function exhibitsInWing (catalogue: Catalogue, wingId: WingId): Exhibit[]
{
    return catalogue.exhibits
        .filter((e) => wingForYear(e.year)?.id === wingId)
        .sort((a, b) => a.year - b.year || a.id.localeCompare(b.id));
}

export function exhibitPath (id: string): string
{
    return `/objets/${encodeURIComponent(id)}`;
}
