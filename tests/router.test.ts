import { describe, expect, it } from 'vitest';
import { parseRoute } from '../apps/web/src/router';

describe('museum routes', () => {
    it.each([
        ['/', { name: 'lobby' }],
        ['/ailes/2026-2035/', { name: 'wing', wingId: '2026-2035' }],
        ['/objets/banc%2Ddes%2Dgraines', { name: 'exhibit', id: 'banc-des-graines' }],
        ['/expositions', { name: 'list' }],
        ['/visites', { name: 'tours' }],
        ['/collections', { name: 'collections' }],
        ['/a-propos', { name: 'about' }],
        ['/roulette', { name: 'roulette' }],
        ['/ailes/2026-2036', { name: 'notfound' }],
        ['/objets/%E0%A4%A', { name: 'notfound' }],
        ['/collections/inconnu', { name: 'notfound' }]
    ])('parses %s', (path, route) => expect(parseRoute(path)).toEqual(route));
});
