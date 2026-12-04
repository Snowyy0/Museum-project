import { catalogue } from '@musea/shared/content';
import {
    RECEPTIONIST_LIMITS,
    isMascotMood,
    sanitizeReplyText,
    sanitizeSuggestions,
    validateReceptionistActions,
    type ReceptionistContext,
    type ReceptionistReply,
    type ReceptionistTurn
} from '@musea/shared/receptionist';
import { localReceptionistReply, starterSuggestions } from './local';

/*
 * Browser client for POST /api/receptionist.
 * Sends only the museum question, recent in-memory turns and anonymous visit progress.
 * Automatically falls back to the labelled local engine when the model is unavailable or offline.
 */

function isRecord (value: unknown): value is Record<string, unknown>
{
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function askReceptionist (
    rawMessage: string,
    history: readonly ReceptionistTurn[],
    context: ReceptionistContext
): Promise<ReceptionistReply>
{
    const message = rawMessage.trim().slice(0, RECEPTIONIST_LIMITS.messageChars);
    if (!message) return localReceptionistReply('aide', context);

    const trimmedHistory = history
        .slice(-RECEPTIONIST_LIMITS.historyTurns)
        .map((turn) => ({ role: turn.role, content: turn.content.slice(0, RECEPTIONIST_LIMITS.turnChars) }));

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10500);
    try
    {
        const res = await fetch('/api/receptionist', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message, history: trimmedHistory, context }),
            credentials: 'same-origin',
            signal: controller.signal
        });
        if (!res.ok) throw new Error(String(res.status));
        const body: unknown = await res.json();
        if (!isRecord(body) || body.source !== 'model') throw new Error('invalid source');

        const reply = sanitizeReplyText(body.reply);
        if (!reply) throw new Error('empty reply');

        const mood = isMascotMood(body.mood) ? body.mood : 'talk';
        const actions = validateReceptionistActions(body.actions, catalogue);
        const suggestions = sanitizeSuggestions(body.suggestions);
        return {
            reply,
            mood,
            actions,
            suggestions: suggestions.length > 0 ? suggestions : starterSuggestions(context),
            source: 'model'
        };
    }
    catch
    {
        return localReceptionistReply(message, context);
    }
    finally
    {
        clearTimeout(timer);
    }
}
