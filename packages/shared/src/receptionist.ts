// Shared contract, mood vocabulary, and grounding validators for MUSEA's interactive AI receptionist.
// Imported by both server/musea-receptionist.ts and apps/web/src/receptionist/*.

import { exhibitPath, getWing, isWingId, type Catalogue, type WingId } from './index';

export const MASCOT_MOODS = ['idle', 'wave', 'talk', 'think', 'celebrate', 'curious'] as const;
export type MascotMood = (typeof MASCOT_MOODS)[number];

export const RECEPTIONIST_LOCATIONS = ['lobby', 'wing', 'roulette', 'list', 'other'] as const;
export type ReceptionistLocation = (typeof RECEPTIONIST_LOCATIONS)[number];

export const RECEPTIONIST_ROUTES = ['/', '/expositions', '/visites', '/collections', '/roulette', '/a-propos'] as const;
export type ReceptionistRoute = (typeof RECEPTIONIST_ROUTES)[number];

export const RECEPTIONIST_COMMANDS = ['start-tour', 'coffee', 'retro-pc'] as const;
export type ReceptionistCommand = (typeof RECEPTIONIST_COMMANDS)[number];

export type ReceptionistAction =
    | { kind: 'exhibit'; exhibitId: string; label: string }
    | { kind: 'wing'; wingId: WingId; label: string }
    | { kind: 'route'; path: ReceptionistRoute; label: string }
    | { kind: 'command'; command: ReceptionistCommand; label: string };

export interface ReceptionistTurn {
    role: 'user' | 'assistant';
    content: string;
}

export interface ReceptionistContext {
    location: ReceptionistLocation;
    wingId?: WingId | null;
    restored: readonly string[];
    balance: number;
}

export interface ReceptionistRequest {
    message: string;
    history: readonly ReceptionistTurn[];
    context: ReceptionistContext;
}

export interface ReceptionistReply {
    reply: string;
    mood: MascotMood;
    actions: ReceptionistAction[];
    suggestions: string[];
    source: 'model' | 'local';
}

export const RECEPTIONIST_LIMITS = {
    messageChars: 280,
    turnChars: 360,
    historyTurns: 6,
    replyChars: 520,
    maxActions: 3,
    maxSuggestions: 3,
    labelChars: 64,
    suggestionChars: 64
} as const;

export function isMascotMood (value: unknown): value is MascotMood
{
    return typeof value === 'string' && (MASCOT_MOODS as readonly string[]).includes(value);
}

export function isReceptionistLocation (value: unknown): value is ReceptionistLocation
{
    return typeof value === 'string' && (RECEPTIONIST_LOCATIONS as readonly string[]).includes(value);
}

function isRecord (value: unknown): value is Record<string, unknown>
{
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanText (raw: string, maxChars: number): string
{
    // Strip markdown links [label](url), bare URLs, HTML brackets and control characters.
    const stripped = raw
        .replace(/\[([^\]]+)\]\((?:https?:\/\/|\/\/)[^)]+\)/gi, '$1')
        .replace(/\b(?:https?:\/\/|www\.)\S+/gi, '')
        .replace(/[<>]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    if (stripped.length <= maxChars) return stripped;
    const cut = stripped.lastIndexOf(' ', maxChars - 1);
    return `${stripped.slice(0, cut > 20 ? cut : maxChars - 1).trim()}…`;
}

export function sanitizeReplyText (raw: unknown): string | null
{
    if (typeof raw !== 'string') return null;
    const text = cleanText(raw, RECEPTIONIST_LIMITS.replyChars);
    return text.length >= 4 ? text : null;
}

export function sanitizeSuggestions (raw: unknown): string[]
{
    if (!Array.isArray(raw)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of raw)
    {
        if (typeof item !== 'string') continue;
        const text = cleanText(item, RECEPTIONIST_LIMITS.suggestionChars);
        if (text.length < 3) continue;
        const key = text.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(text);
        if (out.length >= RECEPTIONIST_LIMITS.maxSuggestions) break;
    }
    return out;
}

const ROUTE_DEFAULT_LABELS: Record<ReceptionistRoute, string> = {
    '/': 'Retour au hall',
    '/expositions': 'Voir toutes les expositions',
    '/visites': 'Voir les visites guidées',
    '/collections': 'Voir mes collections',
    '/roulette': 'Aller à la Roulette du Temps',
    '/a-propos': 'À propos de MUSEA 2046'
};

const COMMAND_DEFAULT_LABELS: Record<ReceptionistCommand, string> = {
    'start-tour': 'Commencer la visite guidée',
    coffee: 'Pause café au comptoir Litha',
    'retro-pc': 'Ouvrir l’ordinateur rétro (D-Studio)'
};

function safeLabel (raw: unknown, fallback: string): string
{
    if (typeof raw !== 'string') return fallback;
    const cleaned = cleanText(raw, RECEPTIONIST_LIMITS.labelChars);
    return cleaned.length >= 2 ? cleaned : fallback;
}

/** Keep only actions grounded in the real museum catalogue, wings, routes or safe commands. */
export function validateReceptionistActions (raw: unknown, catalogue: Catalogue): ReceptionistAction[]
{
    if (!Array.isArray(raw)) return [];
    const seen = new Set<string>();
    const out: ReceptionistAction[] = [];

    for (const item of raw)
    {
        if (!isRecord(item) || typeof item.kind !== 'string') continue;

        if (item.kind === 'exhibit' && typeof item.exhibitId === 'string')
        {
            const exhibit = catalogue.byId.get(item.exhibitId);
            if (!exhibit) continue;
            const key = `exhibit:${exhibit.id}`;
            if (seen.has(key)) continue;
            seen.add(key);
            out.push({
                kind: 'exhibit',
                exhibitId: exhibit.id,
                label: safeLabel(item.label, `Ouvrir « ${exhibit.title} »`)
            });
        }
        else if (item.kind === 'wing' && typeof item.wingId === 'string' && isWingId(item.wingId))
        {
            const wing = getWing(item.wingId);
            if (!wing) continue;
            const key = `wing:${wing.id}`;
            if (seen.has(key)) continue;
            seen.add(key);
            out.push({
                kind: 'wing',
                wingId: wing.id,
                label: safeLabel(item.label, `Aller à l’aile ${wing.from}–${wing.to}`)
            });
        }
        else if (item.kind === 'route' && typeof item.path === 'string'
            && (RECEPTIONIST_ROUTES as readonly string[]).includes(item.path))
        {
            const path = item.path as ReceptionistRoute;
            const key = `route:${path}`;
            if (seen.has(key)) continue;
            seen.add(key);
            out.push({
                kind: 'route',
                path,
                label: safeLabel(item.label, ROUTE_DEFAULT_LABELS[path])
            });
        }
        else if (item.kind === 'command' && typeof item.command === 'string'
            && (RECEPTIONIST_COMMANDS as readonly string[]).includes(item.command))
        {
            const command = item.command as ReceptionistCommand;
            const key = `command:${command}`;
            if (seen.has(key)) continue;
            seen.add(key);
            out.push({
                kind: 'command',
                command,
                label: safeLabel(item.label, COMMAND_DEFAULT_LABELS[command])
            });
        }

        if (out.length >= RECEPTIONIST_LIMITS.maxActions) break;
    }

    return out;
}

export function actionToTarget (action: ReceptionistAction): { href?: string; command?: ReceptionistCommand }
{
    switch (action.kind)
    {
        case 'exhibit': return { href: exhibitPath(action.exhibitId) };
        case 'wing': return { href: `/ailes/${action.wingId}` };
        case 'route': return { href: action.path };
        case 'command': return { command: action.command };
    }
}
