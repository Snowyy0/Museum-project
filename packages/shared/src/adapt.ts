// Accessible rewrites of a plaque (Roue du Confort). Shared by the server, which checks what the
// model writes, and by the browser, which builds the local version when the model is offline.
// Every rewrite uses only the plaque: title, year, room, summary and long text.

import { ROOM_LABELS, FICTION_LABEL, type Exhibit } from './index';

export const ADAPT_MODES = ['puces', 'falc', 'audio'] as const;
export type AdaptMode = (typeof ADAPT_MODES)[number];

export const ADAPT_LABELS: Record<AdaptMode, string> = {
    puces: 'L’essentiel en points',
    falc: 'Facile à lire et à comprendre',
    audio: 'Script de narration'
};

export function isAdaptMode (value: unknown): value is AdaptMode
{
    return typeof value === 'string' && (ADAPT_MODES as readonly string[]).includes(value);
}

/** Bounds of an accepted rewrite (lines, characters per line). */
export const ADAPT_LIMITS: Record<AdaptMode, { min: number; max: number; chars: number }> = {
    puces: { min: 2, max: 6, chars: 140 },
    falc: { min: 2, max: 8, chars: 120 },
    audio: { min: 3, max: 10, chars: 220 }
};

export function sentences (text: string): string[]
{
    // Split after . ! ? … only when a new sentence starts (a capital or an opening quote), so a quoted
    // question such as « Où as-tu bu aujourd’hui ? » stays inside its sentence.
    const parts = text.split(/(?<=[.!?…])\s+(?=[\p{Lu}«“])/u).map((s) => s.trim()).filter(Boolean);
    return parts.reduce<string[]>((out, p) => {
        if (out.length > 0 && p.length < 4) out[out.length - 1] += ` ${p}`;
        else out.push(p);
        return out;
    }, []);
}

const capital = (s: string): string => s.charAt(0).toLocaleUpperCase('fr-FR') + s.slice(1);
const ended = (s: string): string => (/[.!?…»]$/u.test(s) ? s : `${s}.`);

/**
 * Split a long sentence into shorter sentences: at strong breaks (; : , puis , et , mais), and at a
 * plain comma only when both sides are long enough to stand alone. Short or circumstantial opening
 * clauses (« Chaque printemps, », « Pendant l’été de 2011, ») stay with what follows.
 */
function clauses (sentence: string, limit: number): string[]
{
    if (sentence.length <= limit) return [sentence];
    const body = sentence.replace(/[.!?…]$/u, '');
    const strong = body.split(/\s*(?:;|:(?!\s*«)|,\s+(?=puis\b|et\b|mais\b))\s*/u).map((p) => p.trim()).filter(Boolean);
    const parts = strong.flatMap((part) => {
        if (part.length <= limit) return [part];
        const pieces = part.split(/,\s+/u);
        const out: string[] = [];
        for (const piece of pieces)
        {
            const last = out[out.length - 1];
            if (last !== undefined && (last.length < 35 || piece.length < 35)) out[out.length - 1] = `${last}, ${piece}`;
            else out.push(piece);
        }
        return out;
    });
    const merged = parts.reduce<string[]>((out, p) => {
        const last = out[out.length - 1];
        const opening = out.length === 1 && /^(pendant|chaque|depuis|dans|en|après|avant|cette|ce|lors|au|aux|à|un jour|le soir|la nuit)\b/iu.test(last ?? '');
        if (last !== undefined && (last.length < 28 || opening)) out[out.length - 1] = `${last}, ${p}`;
        else out.push(p);
        return out;
    }, []);
    if (merged.length < 2) return [sentence];
    return merged.map((p) => ended(capital(p)));
}

/** Keep every line within `chars`: cut into balanced parts at spaces, marked with an ellipsis. */
function fit (line: string, chars: number): string[]
{
    if (line.length <= chars) return [line];
    const count = Math.ceil(line.length / (chars - 2));
    const size = Math.ceil(line.length / count);
    const out: string[] = [];
    let rest = line;
    while (rest.length > chars - 2)
    {
        const cut = rest.lastIndexOf(' ', Math.min(size, chars - 2));
        const at = cut > 0 ? cut : chars - 2;
        out.push(`${rest.slice(0, at)}…`);
        rest = `…${rest.slice(at).trim()}`;
    }
    out.push(rest);
    return out;
}

/** The local version, built only from the plaque's own sentences. */
export function localAdaptation (exhibit: Exhibit, mode: AdaptMode): string[]
{
    const body = sentences(exhibit.longText);
    const room = ROOM_LABELS[exhibit.room];
    switch (mode)
    {
        case 'puces':
            return [exhibit.summary, ...body].flatMap((s) => clauses(s, 110)).map((s) => s.replace(/\.$/u, ''))
                .flatMap((s) => fit(s, ADAPT_LIMITS.puces.chars)).slice(0, ADAPT_LIMITS.puces.max);
        case 'falc':
            return [exhibit.summary, ...body].flatMap((s) => clauses(s, 80))
                .flatMap((s) => fit(s, ADAPT_LIMITS.falc.chars)).slice(0, ADAPT_LIMITS.falc.max);
        case 'audio':
            return [
                `${exhibit.title}.`,
                `${FICTION_LABEL}, ${exhibit.year}, salle ${room}.`,
                exhibit.summary,
                ...body
            ].flatMap((s) => fit(s, ADAPT_LIMITS.audio.chars)).slice(0, ADAPT_LIMITS.audio.max);
    }
}

// ---- Grounding check: the model may reorder and simplify, never add facts.

const NUMBER_WORDS: Record<string, string> = {
    un: '1', une: '1', deux: '2', trois: '3', quatre: '4', cinq: '5', six: '6', sept: '7', huit: '8', neuf: '9', dix: '10',
    onze: '11', douze: '12', treize: '13', quatorze: '14', quinze: '15', seize: '16', vingt: '20', trente: '30',
    quarante: '40', cinquante: '50', soixante: '60', cent: '100', mille: '1000', premier: '1', première: '1'
};

/** Common French words a simpler rewrite may use without adding facts. */
const PLAIN_WORDS = ('souvenir imaginé imaginée musée plaque histoire salle année aile ensemble chose choses '
    + 'personne personnes monde gens aussi alors ainsi après avant pendant ensuite enfin cette cela ceci ils elles '
    + 'leur leurs avec dans pour sans sous vers chez entre comme quand très plus moins encore toujours jamais '
    + 'faire fait font peut peuvent avoir était étaient sont être aider aide aident permet permettent utiliser '
    + 'utilise utilisent montre montrent raconte racontent parle parlent appelle appelé appelée grand grande petit '
    + 'petite nouveau nouvelle nouvelles premier première dernier dernière autre autres même mêmes beaucoup '
    + 'idée idées point points voici écoute écoutez imaginez imagine début résumé essentiel facile simple');

const normalize = (s: string): string => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const PLAIN = new Set(PLAIN_WORDS.split(' ').map(normalize));
const words = (s: string): string[] => normalize(s).match(/[a-z]+/g) ?? [];
const stem = (w: string): string => w.slice(0, 5);

function numbersIn (text: string): Set<string>
{
    const found = new Set<string>(text.match(/\d+/g) ?? []);
    for (const w of normalize(text).match(/[a-z]+/g) ?? []) if (NUMBER_WORDS[w]) found.add(NUMBER_WORDS[w]);
    return found;
}

export interface Grounding { ok: boolean; reason?: string }

/** Accept a rewrite only if it stays within the plaque: bounded size, no new numbers, mostly its words. */
export function checkGrounding (lines: unknown, exhibit: Exhibit, mode: AdaptMode): Grounding
{
    const limits = ADAPT_LIMITS[mode];
    if (!Array.isArray(lines) || lines.length < limits.min || lines.length > limits.max) return { ok: false, reason: 'size' };
    if (!lines.every((l) => typeof l === 'string' && l.trim().length >= 3 && l.length <= limits.chars)) return { ok: false, reason: 'line' };
    const text = (lines as string[]).join(' ');
    if (/https?:|www\.|<|>|\{|\}/i.test(text)) return { ok: false, reason: 'markup' };
    const source = [exhibit.title, String(exhibit.year), ROOM_LABELS[exhibit.room], FICTION_LABEL, exhibit.summary, exhibit.longText, ...exhibit.tags].join(' ');
    const sourceNumbers = numbersIn(source);
    for (const n of numbersIn(text)) if (!sourceNumbers.has(n)) return { ok: false, reason: `number ${n}` };
    const known = new Set(words(source).map(stem));
    const content = words(text).filter((w) => w.length >= 5);
    if (content.length === 0) return { ok: false, reason: 'empty' };
    const grounded = content.filter((w) => known.has(stem(w)) || PLAIN.has(w)).length;
    const ratio = grounded / content.length;
    const need = mode === 'falc' ? 0.6 : 0.7;
    return ratio >= need ? { ok: true } : { ok: false, reason: `words ${Math.round(ratio * 100)} %` };
}
