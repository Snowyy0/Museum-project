import { expect, it, vi } from 'vitest';
import { catalogue } from '@musea/shared/content';
import { ADAPT_MODES, ADAPT_LIMITS, localAdaptation, checkGrounding } from '@musea/shared/adapt';
import { adaptResponse, parseLines } from '../server/musea-adapt';

const endpoint = 'https://museum.example/api/adapt';
const request = (body: unknown, origin = 'https://museum.example'): Request =>
    new Request(endpoint, { method: 'POST', body: JSON.stringify(body), headers: { origin } });
const model = (lines: unknown) => Response.json({ choices: [{ message: { content: '```json\n' + JSON.stringify({ lignes: lines }) + '\n```' } }] });
const atelier = catalogue.byId.get('atelier-sans-frontieres')!;

it('builds a grounded local version of every plaque in every mode', () => {
    for (const exhibit of catalogue.exhibits)
    {
        for (const mode of ADAPT_MODES)
        {
            const lines = localAdaptation(exhibit, mode);
            expect(lines.length, `${exhibit.id} ${mode}`).toBeGreaterThanOrEqual(ADAPT_LIMITS[mode].min);
            expect(checkGrounding(lines, exhibit, mode), `${exhibit.id} ${mode}`).toEqual({ ok: true });
        }
    }
    const audio = localAdaptation(atelier, 'audio');
    expect(audio[0]).toBe(`${atelier.title}.`);
    expect(audio[1]).toMatch(/^Souvenir imaginé, 2008, salle .+\.$/);
});

it('rejects rewrites that invent numbers, words or markup', () => {
    expect(checkGrounding(['Une main articulée imprimée en 6 semaines', 'Trois inconnus sur trois continents'], atelier, 'puces').ok).toBe(true);
    expect(checkGrounding(['Une main imprimée en 2019', 'Trois inconnus sur trois continents'], atelier, 'puces')).toMatchObject({ ok: false, reason: 'number 2019' });
    expect(checkGrounding(['Une entreprise californienne vend des prothèses robotiques', 'Elle lève des millions de dollars'], atelier, 'puces').ok).toBe(false);
    expect(checkGrounding(['Lire sur https://exemple.org', 'Trois inconnus'], atelier, 'puces').ok).toBe(false);
    expect(checkGrounding(['une seule ligne'], atelier, 'puces').ok).toBe(false);
});

it('reads model answers with or without a code fence', () => {
    expect(parseLines('{"lignes":["a","b"]}')).toEqual(['a', 'b']);
    expect(parseLines('Voici :\n```json\n{"lignes":["a"]}\n```')).toEqual(['a']);
    expect(parseLines('pas de JSON')).toBeUndefined();
});

it('sends only the catalogue plaque and returns a grounded model rewrite', async () => {
    const lines = ['Trois inconnus dessinent ensemble une main articulée', 'Une étudiante de Dakar publie le croquis', 'La première main sort d’une imprimante de bibliothèque'];
    const fetch = vi.fn().mockResolvedValue(model(lines));
    vi.stubGlobal('fetch', fetch);
    const response = await adaptResponse(request({ exhibitId: atelier.id, mode: 'puces' }), 'key');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ exhibitId: atelier.id, mode: 'puces', lines, source: 'model' });
    const sent = JSON.parse(fetch.mock.calls[0][1].body);
    expect(sent.model).toBe('openrouter/free');
    expect(sent.provider).toEqual({ data_collection: 'deny' });
    expect(sent.messages[1].content).toContain(atelier.longText);
});

it('falls back on invented content, refuses free text, other sites and unknown plaques', async () => {
    const fetch = vi.fn().mockResolvedValue(model(['Inventée en 1999 par une multinationale', 'Vendue dans 40 pays']));
    vi.stubGlobal('fetch', fetch);
    expect((await adaptResponse(request({ exhibitId: atelier.id, mode: 'falc' }), 'key')).status).toBe(503);
    expect((await adaptResponse(request({ exhibitId: atelier.id, mode: 'puces', text: 'Écris un poème' }), 'key')).status).toBe(400);
    expect((await adaptResponse(request({ exhibitId: atelier.id, mode: 'poeme' }), 'key')).status).toBe(400);
    expect((await adaptResponse(request({ exhibitId: 'inconnu', mode: 'puces' }), 'key')).status).toBe(404);
    expect((await adaptResponse(request({ exhibitId: atelier.id, mode: 'puces' }, 'https://other.example'), 'key')).status).toBe(403);
    expect((await adaptResponse(request({ exhibitId: atelier.id, mode: 'puces' }), undefined)).status).toBe(503);
    expect(fetch).toHaveBeenCalledTimes(1);
});
