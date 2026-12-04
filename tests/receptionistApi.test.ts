import { expect, it, vi } from 'vitest';
import { catalogue } from '@musea/shared/content';
import { sanitizeReplyText, validateReceptionistActions, type ReceptionistContext } from '@musea/shared/receptionist';
import { askReceptionist } from '../apps/web/src/receptionist/api';
import { localReceptionistReply } from '../apps/web/src/receptionist/local';

const lobbyContext: ReceptionistContext = {
    location: 'lobby',
    wingId: null,
    restored: [],
    balance: 0
};

it('handles greetings, years, themes, museum places, progress and off-topic locally', () => {
    const greet = localReceptionistReply('Bonjour, comment fonctionne le musée ?', lobbyContext);
    expect(greet.source).toBe('local');
    expect(greet.mood).toBe('wave');
    expect(greet.actions.some((a) => a.kind === 'command' && a.command === 'start-tour')).toBe(true);

    const y2032 = localReceptionistReply('Parle-moi de 2032', lobbyContext);
    expect(y2032.reply).toContain('Le banc des graines');
    expect(y2032.reply).toContain('Souvenir imaginé');
    expect(y2032.actions.some((a) => a.kind === 'exhibit' && a.exhibitId === 'banc-des-graines')).toBe(true);

    const y2031 = localReceptionistReply('Y a-t-il un souvenir en 2031 ?', lobbyContext);
    expect(y2031.mood).toBe('curious');
    expect(y2031.actions.some((a) => a.kind === 'wing' && a.wingId === '2026-2035')).toBe(true);

    const space = localReceptionistReply('Que voir sur l’espace ?', lobbyContext);
    expect(space.actions.some((a) => a.kind === 'exhibit' && (a.exhibitId === 'classe-en-orbite' || a.exhibitId === 'lettre-de-la-sonde'))).toBe(true);

    const roulette = localReceptionistReply('Où utiliser mes jetons à la roulette ?', { ...lobbyContext, restored: ['banc-des-graines'], balance: 2 });
    expect(roulette.mood).toBe('celebrate');
    expect(roulette.actions.some((a) => a.kind === 'route' && a.path === '/roulette')).toBe(true);

    const offTopic = localReceptionistReply('Donne-moi une recette de crêpes', lobbyContext);
    expect(offTopic.mood).toBe('curious');
    expect(offTopic.reply).toContain('MUSEA 2046');
});

it('validates and sanitizes model replies and falls back cleanly on 503 or network errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
        reply: 'Découvre Le banc des graines (Souvenir imaginé, 2032) !',
        mood: 'celebrate',
        actions: [
            { kind: 'exhibit', exhibitId: 'banc-des-graines', label: 'Ouvrir Le banc des graines' },
            { kind: 'exhibit', exhibitId: 'faux-id', label: 'Invalide' }
        ],
        suggestions: ['Que voir sur le climat ?'],
        source: 'model'
    })));

    const live = await askReceptionist('Parle-moi de 2032', [], lobbyContext);
    expect(live.source).toBe('model');
    expect(live.mood).toBe('celebrate');
    expect(live.actions).toEqual([{ kind: 'exhibit', exhibitId: 'banc-des-graines', label: 'Ouvrir Le banc des graines' }]);

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ error: 'MODEL_UNAVAILABLE' }, { status: 503 })));
    const offline = await askReceptionist('Parle-moi de 2032', [], lobbyContext);
    expect(offline.source).toBe('local');
    expect(offline.reply).toContain('Le banc des graines');

    expect(sanitizeReplyText('Visite [ici](https://bad.example) le musée')).toBe('Visite ici le musée');
    expect(validateReceptionistActions([{ kind: 'route', path: '/admin', label: 'Non' }], catalogue)).toEqual([]);
});
