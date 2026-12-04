import { expect, it, vi } from 'vitest';
import { catalogue } from '@musea/shared/content';
import { INTEREST_TAGS, localRecommendation, recommend } from '../apps/web/src/api/curatorApi';

it('normalizes allowlisted tags, deduplicates them and limits exclusions to public IDs', async () => {
    const tag = INTEREST_TAGS.find((value) => /[^\x00-\x7f]/.test(value)) ?? INTEREST_TAGS[0];
    const variant = ' ' + tag.toUpperCase().normalize('NFD').replace(/\p{Diacritic}/gu, '') + ' ';
    const excluded = catalogue.exhibits[0].id;
    const fetch = vi.fn().mockRejectedValue(new Error('offline'));
    vi.stubGlobal('fetch', fetch);
    const result = await recommend([variant, tag, 'free text'], [], [excluded, 'unknown', excluded]);
    expect(result).toEqual(localRecommendation([tag], [], [excluded]));
    expect(result).toMatchObject({ source: 'local' });
    expect(result?.exhibitId).not.toBe(excluded);
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ tags: [tag], exclude: [excluded] });
});

it('falls back when the model recommendation is unknown or excluded', async () => {
    const excluded = catalogue.exhibits[0].id;
    for (const exhibitId of [excluded, 'missing'])
    {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ exhibitId, source: 'model', reason: 'Suggestion' })));
        expect(await recommend([], [], [excluded])).toMatchObject({ source: 'local' });
    }
    expect(localRecommendation([], [], catalogue.exhibits.map((e) => e.id))).toBeNull();
});
