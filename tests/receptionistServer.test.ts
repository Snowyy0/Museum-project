import { expect, it, vi } from 'vitest';
import { parseReceptionistPayload, receptionistResponse } from '../server/musea-receptionist';

const endpoint = 'https://museum.example/api/receptionist';
const baseContext = { location: 'lobby', wingId: null, restored: [], balance: 0 };

const makeRequest = (body: unknown, origin = 'https://museum.example', method = 'POST'): Request =>
    new Request(endpoint, {
        method,
        body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
        headers: { origin }
    });

it('sends grounded museum catalogue to OpenRouter and strips hallucinated actions or URLs', async () => {
    const modelJson = JSON.stringify({
        reply: 'Bienvenue ! Découvre « Le banc des graines » (Souvenir imaginé, 2032). Plus d’infos sur https://evil.example/spam.',
        mood: 'wave',
        actions: [
            { kind: 'exhibit', exhibitId: 'banc-des-graines', label: 'Ouvrir Le banc des graines' },
            { kind: 'exhibit', exhibitId: 'invention-imaginaire-inconnue', label: 'Faux souvenir' },
            { kind: 'route', path: 'https://evil.example', label: 'Lien externe' },
            { kind: 'wing', wingId: '2026-2035', label: 'Aile 2026–2035' }
        ],
        suggestions: ['Que voir sur le climat ?', 'Comment gagner des jetons ?']
    });
    const fetch = vi.fn().mockResolvedValue(Response.json({
        choices: [{ message: { content: '```json\n' + modelJson + '\n```' } }]
    }));
    vi.stubGlobal('fetch', fetch);

    const response = await receptionistResponse(
        makeRequest({ message: 'Parle-moi de 2032', history: [], context: baseContext }),
        'example-key'
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.source).toBe('model');
    expect(body.mood).toBe('wave');
    expect(body.reply).toContain('Le banc des graines');
    expect(body.reply).not.toContain('https://evil.example');
    expect(body.actions).toEqual([
        { kind: 'exhibit', exhibitId: 'banc-des-graines', label: 'Ouvrir Le banc des graines' },
        { kind: 'wing', wingId: '2026-2035', label: 'Aile 2026–2035' }
    ]);
    expect(body.suggestions).toEqual(['Que voir sur le climat ?', 'Comment gagner des jetons ?']);

    const sent = JSON.parse(fetch.mock.calls[0][1].body);
    expect(sent.model).toBe('openrouter/free');
    expect(sent.provider).toEqual({ data_collection: 'deny' });
    expect(sent.messages[0].content).toContain('MUSEA 2046');
    expect(sent.messages[0].content).toContain('banc-des-graines');
    expect(sent.messages.at(-1)).toEqual({ role: 'user', content: 'Parle-moi de 2032' });
});

it('rejects bad methods, cross-origin requests, oversized or invalid inputs, and missing key', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    expect((await receptionistResponse(makeRequest({}, 'https://museum.example', 'GET'), 'key')).status).toBe(405);
    expect((await receptionistResponse(makeRequest({ message: 'Bonjour', history: [], context: baseContext }, 'https://other.example'), 'key')).status).toBe(403);
    expect((await receptionistResponse(makeRequest('x'.repeat(5000)), 'key')).status).toBe(413);
    expect((await receptionistResponse(makeRequest({ message: '   ', history: [], context: baseContext }), 'key')).status).toBe(400);
    expect((await receptionistResponse(makeRequest({ message: 'Bonjour', history: [], context: { ...baseContext, restored: ['unknown-id'] } }), 'key')).status).toBe(400);
    expect((await receptionistResponse(makeRequest({ message: 'Bonjour', history: [], context: baseContext }), undefined)).status).toBe(503);
    expect(fetch).not.toHaveBeenCalled();
});

it('returns 503 when the model returns non-JSON or an empty reply', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content: 'Pas du JSON' } }] }));
    vi.stubGlobal('fetch', fetch);

    const response = await receptionistResponse(
        makeRequest({ message: 'Bonjour', history: [], context: baseContext }),
        'key'
    );
    expect(response.status).toBe(503);
    expect(parseReceptionistPayload('{"reply":"ok"}')).toEqual({ reply: 'ok' });
    expect(parseReceptionistPayload('aucun objet')).toBeNull();
});
