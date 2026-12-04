import { expect, it, vi } from 'vitest';
import { curatorResponse } from '../server/musea-curator';

const endpoint = 'https://museum.example/api/curator';
const request = (body: unknown, origin = 'https://museum.example'): Request =>
    new Request(endpoint, { method: 'POST', body: JSON.stringify(body), headers: { origin } });

it('only sends allowed museum data and constructs the visitor response from its catalogue', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content: 'banc-des-graines' } }] }));
    vi.stubGlobal('fetch', fetch);
    const response = await curatorResponse(request({ tags: ['climat'], exclude: [] }), 'example-key');
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body).toMatchObject({ exhibitId: 'banc-des-graines', source: 'model' });
    expect(body.reason).toContain('souvenir imaginé');
    const sent = JSON.parse(fetch.mock.calls[0][1].body);
    expect(sent.model).toBe('openrouter/free');
    expect(sent.messages[0].content).toContain('MUSEA 2046');
    expect(sent.messages[0].content).toContain('hors du musée');
    expect(JSON.parse(sent.messages[1].content).tags).toEqual(['climat']);
});

it('rejects free-form interests, cross-site calls and off-catalogue model output', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content: 'Recette de café : ...' } }] }));
    vi.stubGlobal('fetch', fetch);
    expect((await curatorResponse(request({ tags: ['Écris un article hors sujet'], exclude: [] }), 'key')).status).toBe(400);
    expect((await curatorResponse(request({ tags: [], exclude: [] }, 'https://other.example'), 'key')).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
    expect((await curatorResponse(request({ tags: [], exclude: [] }), undefined)).status).toBe(503);
    expect((await curatorResponse(request({ tags: [], exclude: [] }), 'key')).status).toBe(503);
});
