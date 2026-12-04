import { FICTION_LABEL, ROOM_LABELS, exhibitsInWing, getWing, wingForYear, type Exhibit } from '@musea/shared';
import { catalogue } from '@musea/shared/content';
import type { ReceptionistAction, ReceptionistContext, ReceptionistReply } from '@musea/shared/receptionist';

/*
 * Smart local receptionist engine. Keeps MUSEA helpful, warm, grounded in the real museum catalogue
 * and capable of offering clickable museum actions even when the AI model is offline or unconfigured.
 */

const STOP_WORDS = new Set([
    'alors', 'apres', 'aussi', 'autre', 'aux', 'avant', 'avec', 'avoir', 'cet', 'ces', 'cette',
    'comme', 'comment', 'dans', 'depuis', 'des', 'dire', 'donne', 'elle', 'elles', 'encore',
    'entre', 'est', 'etre', 'faire', 'fais', 'ici', 'les', 'mais', 'merci', 'moi', 'mon', 'musee',
    'musea', 'non', 'nos', 'notre', 'nous', 'oui', 'par', 'parle', 'parler', 'pas', 'peut', 'peux',
    'plus', 'pour', 'pourquoi', 'quand', 'que', 'quel', 'quelle', 'quelles', 'quels', 'qui', 'quoi',
    'sans', 'ses', 'son', 'sont', 'souvenir', 'souvenirs', 'suis', 'sur', 'toi', 'ton', 'tout',
    'tous', 'toute', 'toutes', 'tres', 'une', 'veut', 'veux', 'voir', 'vos', 'votre', 'vous',
    'objet', 'objets', 'plaque', 'plaques'
]);

const norm = (s: string): string => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const wordList = (s: string): string[] => norm(s).match(/[a-z0-9]+/g) ?? [];
const tokenize = (s: string): string[] =>
    wordList(s).filter((w) => (w.length >= 3 || w === 'ia') && !STOP_WORDS.has(w));

function nextUnrestored (restored: readonly string[]): Exhibit | undefined
{
    const done = new Set(restored);
    return catalogue.byId.get('banc-des-graines') && !done.has('banc-des-graines')
        ? catalogue.byId.get('banc-des-graines')
        : catalogue.exhibits.find((e) => !done.has(e.id));
}

export function starterSuggestions (context: ReceptionistContext): string[]
{
    if (context.location === 'wing' && context.wingId === '2006-2015')
    {
        return ['Que voir dans cette aile ?', 'Parle-moi de l’ordinateur rétro', 'Comment gagner des jetons ?'];
    }
    if (context.location === 'wing' && context.wingId)
    {
        return ['Que voir dans cette aile ?', 'Parle-moi de 2032', 'Où en est ma progression ?'];
    }
    if (context.location === 'roulette')
    {
        return ['Comment fonctionne la Roulette ?', 'Où gagner un jeton Mémoire ?', 'Propose-moi un souvenir'];
    }
    return ['Comment fonctionne le musée ?', 'Parle-moi de 2032', 'Que voir sur le climat ?'];
}

export function welcomeGreeting (context: ReceptionistContext): ReceptionistReply
{
    const total = catalogue.exhibits.length;
    const done = context.restored.length;
    const wing = context.wingId ? getWing(context.wingId) : null;
    const next = nextUnrestored(context.restored);

    if (wing)
    {
        const wingExhibits = exhibitsInWing(catalogue, wing.id);
        const remaining = wingExhibits.find((e) => !context.restored.includes(e.id)) ?? wingExhibits[0];
        const actions: ReceptionistAction[] = [];
        if (remaining) actions.push({ kind: 'exhibit', exhibitId: remaining.id, label: `Ouvrir « ${remaining.title} »` });
        if (wing.id === '2006-2015') actions.push({ kind: 'command', command: 'retro-pc', label: 'Ouvrir D-Studio (PC rétro)' });
        actions.push({ kind: 'route', path: '/', label: 'Retour au hall' });
        return {
            reply: `Bienvenue dans l’aile ${wing.from}–${wing.to} (« ${wing.title} ») ! Je suis MUSEA, ta réceptionniste holographique. Pose-moi une question sur une année, un thème ou un ${FICTION_LABEL.toLowerCase()} de cette décennie.`,
            mood: 'wave',
            actions,
            suggestions: starterSuggestions(context),
            source: 'local'
        };
    }

    const actions: ReceptionistAction[] = [
        { kind: 'command', command: 'start-tour', label: 'Commencer la visite guidée' }
    ];
    if (next) actions.push({ kind: 'exhibit', exhibitId: next.id, label: `Découvrir « ${next.title} »` });
    actions.push({ kind: 'route', path: '/expositions', label: 'Toutes les expositions' });

    const progress = done > 0
        ? `Tu as déjà restauré ${done} souvenir${done > 1 ? 's' : ''} sur ${total}.`
        : `Quatre ailes de 2006 à 2046 t’attendent, chacune pleine de souvenirs imaginés à restaurer.`;

    return {
        reply: `Bonjour et bienvenue à MUSEA 2046 ! Je suis MUSEA, ta réceptionniste holographique. ${progress} Que souhaites-tu explorer aujourd’hui ?`,
        mood: 'wave',
        actions,
        suggestions: starterSuggestions(context),
        source: 'local'
    };
}

function matchesWord (words: readonly string[], tok: string): boolean
{
    return words.some((w) => w === tok || (tok.length >= 4 && w.startsWith(tok)) || (w.length >= 4 && tok.startsWith(w)));
}

function searchCatalogue (query: string, restored: readonly string[]): Array<{ exhibit: Exhibit; score: number }>
{
    const tokens = tokenize(query);
    if (tokens.length === 0) return [];
    const done = new Set(restored);

    return catalogue.exhibits
        .map((exhibit) => {
            const titleWords = wordList(exhibit.title);
            const roomWords = wordList(ROOM_LABELS[exhibit.room]);
            const tags = exhibit.tags.map(norm);
            const summaryWords = wordList(exhibit.summary);
            const longWords = wordList(exhibit.longText);
            const wing = wingForYear(exhibit.year);
            const wingWords = wing ? wordList(wing.title) : [];

            let score = 0;
            for (const tok of tokens)
            {
                if (matchesWord(titleWords, tok)) score += 6;
                if (tags.some((t) => t === tok || (tok.length >= 4 && (t.startsWith(tok) || tok.startsWith(t))))) score += 5;
                if (matchesWord(roomWords, tok)) score += 4;
                if (matchesWord(summaryWords, tok)) score += 3;
                if (matchesWord(longWords, tok)) score += 2;
                if (matchesWord(wingWords, tok)) score += 2;
            }
            if (score > 0 && !done.has(exhibit.id)) score += 1;
            return { exhibit, score };
        })
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score || a.exhibit.year - b.exhibit.year);
}

export function localReceptionistReply (rawMessage: string, context: ReceptionistContext): ReceptionistReply
{
    const text = norm(rawMessage).trim();
    const total = catalogue.exhibits.length;
    const doneCount = context.restored.length;
    const next = nextUnrestored(context.restored);

    // 1. Specific year query (2006–2046 or nearby)
    const yearMatch = text.match(/\b(20\d{2})\b/);
    if (yearMatch)
    {
        const year = Number(yearMatch[1]);
        const wing = wingForYear(year);
        if (!wing)
        {
            return {
                reply: `MUSEA 2046 rassemble uniquement des souvenirs imaginés entre 2006 et 2046. Choisis une année dans cette période et je t’y conduis tout de suite !`,
                mood: 'curious',
                actions: [
                    { kind: 'wing', wingId: '2026-2035', label: 'Aile 2026–2035' },
                    { kind: 'route', path: '/expositions', label: 'Voir toutes les années' }
                ],
                suggestions: ['Parle-moi de 2032', 'Parle-moi de 2046', 'Que voir sur le climat ?'],
                source: 'local'
            };
        }
        const matches = catalogue.exhibits.filter((e) => e.year === year);
        if (matches.length > 0)
        {
            const first = matches[0];
            return {
                reply: `En ${year}, je te recommande « ${first.title} » (${FICTION_LABEL}, salle ${ROOM_LABELS[first.room]}) : ${first.summary}`,
                mood: 'talk',
                actions: [
                    { kind: 'exhibit', exhibitId: first.id, label: `Ouvrir « ${first.title} »` },
                    { kind: 'wing', wingId: wing.id, label: `Aller à l’aile ${wing.from}–${wing.to}` }
                ],
                suggestions: ['Comment restaurer un souvenir ?', 'Un autre souvenir ?', 'Où en est ma progression ?'],
                source: 'local'
            };
        }
        const wingSample = exhibitsInWing(catalogue, wing.id)[0];
        const actions: ReceptionistAction[] = [{ kind: 'wing', wingId: wing.id, label: `Explorer l’aile ${wing.from}–${wing.to}` }];
        if (wingSample) actions.push({ kind: 'exhibit', exhibitId: wingSample.id, label: `Ouvrir « ${wingSample.title} » (${wingSample.year})` });
        return {
            reply: `Aucun souvenir imaginé n’est daté exactement de ${year}, mais cette année appartient à l’aile ${wing.from}–${wing.to} (« ${wing.title} »).${wingSample ? ` Tu peux par exemple y découvrir « ${wingSample.title} » (${wingSample.year}).` : ''}`,
            mood: 'curious',
            actions,
            suggestions: [`Que voir dans l’aile ${wing.from}–${wing.to} ?`, 'Commencer la visite guidée'],
            source: 'local'
        };
    }

    // 2. Current wing question
    if (context.wingId && /\b(cette aile|ici|cette salle|dans cette)\b/.test(text))
    {
        const wing = getWing(context.wingId);
        if (wing)
        {
            const items = exhibitsInWing(catalogue, wing.id);
            const unrestored = items.filter((e) => !context.restored.includes(e.id));
            const pick = unrestored[0] ?? items[0];
            const titles = items.map((e) => `« ${e.title} » (${e.year})`).join(', ');
            const actions: ReceptionistAction[] = [];
            if (pick) actions.push({ kind: 'exhibit', exhibitId: pick.id, label: `Ouvrir « ${pick.title} »` });
            if (wing.id === '2006-2015') actions.push({ kind: 'command', command: 'retro-pc', label: 'Ouvrir D-Studio (PC rétro)' });
            actions.push({ kind: 'route', path: '/', label: 'Retour au hall' });
            return {
                reply: `Dans l’aile ${wing.from}–${wing.to} (« ${wing.title} »), tu peux explorer ${items.length} souvenirs imaginés : ${titles}.`,
                mood: 'talk',
                actions,
                suggestions: ['Où en est ma progression ?', 'Parle-moi de la Roulette'],
                source: 'local'
            };
        }
    }

    // 3. Roulette / Casino / Tokens
    if (/\b(roulette|casino|jeton|jetons|croupier|bille|carte|cartes|probabilit|bluff|confort)\b/.test(text))
    {
        const hasTokens = context.balance > 0;
        const actions: ReceptionistAction[] = [{ kind: 'route', path: '/roulette', label: 'Aller à la Roulette du Temps' }];
        if (!hasTokens && next) actions.push({ kind: 'exhibit', exhibitId: next.id, label: `Restaurer « ${next.title} »` });
        actions.push({ kind: 'route', path: '/collections', label: 'Voir mes cartes' });
        return {
            reply: hasTokens
                ? `Tu disposes de ${context.balance} jeton${context.balance > 1 ? 's' : ''} Mémoire ! Au Salon des Probabilités, la Roulette du Temps te permet de gagner des cartes de souvenirs imaginés (sans argent réel) et d’essayer la Roue du Confort.`
                : `Chaque souvenir imaginé restauré rapporte un jeton Mémoire fictif. Tu peux ensuite le jouer à la Roulette du Temps pour collectionner des cartes, ou tourner gratuitement la Roue du Confort !`,
            mood: hasTokens ? 'celebrate' : 'talk',
            actions,
            suggestions: ['Où en est ma progression ?', 'Comment fonctionne le musée ?'],
            source: 'local'
        };
    }

    // 4. Café Litha / Curator
    if (/\b(cafe|litha|boisson|espresso|cappuccino|conservateur|pause)\b/.test(text))
    {
        return {
            reply: `Au Comptoir Litha du hall, tu peux te préparer une boisson chaude puis discuter avec le conservateur IA : il choisit un souvenir imaginé selon tes thèmes préférés.`,
            mood: 'wave',
            actions: [
                { kind: 'command', command: 'coffee', label: 'Pause café au comptoir Litha' },
                { kind: 'route', path: '/', label: 'Aller au hall' }
            ],
            suggestions: ['Que voir sur le climat ?', 'Que voir sur l’IA ?'],
            source: 'local'
        };
    }

    // 5. Retro PC / D-Studio / Language D
    if (/\b(retro|ordinateur|pc|d-studio|langage d|dlang|wasm|coder|code|defi)\b/.test(text))
    {
        const inFirstWing = context.wingId === '2006-2015';
        return {
            reply: `Dans l’aile 2006–2015 (« Le monde connecté »), un ordinateur rétro de 2006 héberge D-Studio : tu peux y relever des défis de programmation en langage D directement dans le navigateur.`,
            mood: 'talk',
            actions: inFirstWing
                ? [{ kind: 'command', command: 'retro-pc', label: 'Ouvrir D-Studio (PC rétro)' }]
                : [{ kind: 'wing', wingId: '2006-2015', label: 'Aller à l’aile 2006–2015' }],
            suggestions: ['Que voir en 2008 ?', 'Commencer la visite guidée'],
            source: 'local'
        };
    }

    // 6. Collections / Progress
    if (/\b(progres|progression|restaure|restaures|combien|fini|termine|collection|collections|avancement)\b/.test(text))
    {
        if (doneCount >= total)
        {
            return {
                reply: `Bravo ! Tu as restauré les ${total} souvenirs imaginés de MUSEA 2046. Tu peux admirer toute ta collection ou tenter la Roulette du Temps avec tes ${context.balance} jeton${context.balance > 1 ? 's' : ''}.`,
                mood: 'celebrate',
                actions: [
                    { kind: 'route', path: '/collections', label: 'Voir mes collections' },
                    { kind: 'route', path: '/roulette', label: 'Aller à la Roulette du Temps' }
                ],
                suggestions: ['Parle-moi de 2046', 'Pause café au comptoir Litha'],
                source: 'local'
            };
        }
        const actions: ReceptionistAction[] = [];
        if (next) actions.push({ kind: 'exhibit', exhibitId: next.id, label: `Restaurer « ${next.title} »` });
        actions.push({ kind: 'route', path: '/collections', label: 'Voir mes collections' });
        return {
            reply: `Tu as restauré ${doneCount} souvenir${doneCount > 1 ? 's' : ''} sur ${total} et tu as ${context.balance} jeton${context.balance > 1 ? 's' : ''} Mémoire.${next ? ` Je te propose de continuer avec « ${next.title} » (${next.year}, ${FICTION_LABEL}).` : ''}`,
            mood: doneCount > 0 ? 'celebrate' : 'talk',
            actions,
            suggestions: ['Commencer la visite guidée', 'Aller à la Roulette du Temps'],
            source: 'local'
        };
    }

    // 7. Guided Tour
    if (/\b(visite|guidee|parcours|tour|itineraire|commencer)\b/.test(text))
    {
        const tour = catalogue.tours[0];
        return {
            reply: tour
                ? `Je peux lancer la visite guidée « ${tour.title} » : ${tour.description} Elle traverse les quatre décennies en ${tour.stops.length} étapes.`
                : `Je peux te guider à travers les quatre ailes du musée, de 2006 à 2046 !`,
            mood: 'wave',
            actions: [
                { kind: 'command', command: 'start-tour', label: 'Commencer la visite guidée' },
                { kind: 'route', path: '/visites', label: 'Voir les visites guidées' }
            ],
            suggestions: ['Comment gagner des jetons ?', 'Que voir sur le climat ?'],
            source: 'local'
        };
    }

    // 8. Greetings / Help / Identity
    if (/^(bonjour|salut|coucou|hello|hey|bonsoir)\b/.test(text) || /\b(qui es tu|qui es-tu|aide|fonctionne|marche|explique|regles|accueil)\b/.test(text))
    {
        const actions: ReceptionistAction[] = [
            { kind: 'command', command: 'start-tour', label: 'Commencer la visite guidée' }
        ];
        if (next) actions.push({ kind: 'exhibit', exhibitId: next.id, label: `Lire « ${next.title} »` });
        actions.push({ kind: 'route', path: '/expositions', label: 'Vue en liste' });
        return {
            reply: `Je suis MUSEA, la mascotte et réceptionniste holographique de MUSEA 2046 ! Parcours les quatre ailes (2006–2046), lis une plaque puis clique sur « Restaurer ce souvenir » pour réveiller ce ${FICTION_LABEL.toLowerCase()} et gagner un jeton Mémoire.`,
            mood: 'wave',
            actions,
            suggestions: ['Parle-moi de 2032', 'Que voir sur l’espace ?', 'Parle-moi de la Roulette'],
            source: 'local'
        };
    }

    // 9. Catalogue keyword & theme search
    const hits = searchCatalogue(rawMessage, context.restored);
    if (hits.length > 0)
    {
        const top = hits[0].exhibit;
        const second = hits[1]?.exhibit;
        const wing = wingForYear(top.year);
        const actions: ReceptionistAction[] = [
            { kind: 'exhibit', exhibitId: top.id, label: `Ouvrir « ${top.title} »` }
        ];
        if (second) actions.push({ kind: 'exhibit', exhibitId: second.id, label: `Ouvrir « ${second.title} »` });
        else if (wing) actions.push({ kind: 'wing', wingId: wing.id, label: `Aller à l’aile ${wing.from}–${wing.to}` });

        const extra = second ? ` Tu aimeras peut-être aussi « ${second.title} » (${second.year}).` : '';
        return {
            reply: `Voici un ${FICTION_LABEL.toLowerCase()} qui correspond à ta recherche : « ${top.title} » (${top.year}, ${ROOM_LABELS[top.room]}). ${top.summary}${extra}`,
            mood: 'talk',
            actions,
            suggestions: ['Un autre souvenir sur la santé ?', 'Où en est ma progression ?', 'Aller à la Roulette du Temps'],
            source: 'local'
        };
    }

    // 10. Suggestion request ("propose", "idee", "conseil", "autre")
    if (/\b(propose|idee|conseil|recommande|autre|decouvrir|surprends)\b/.test(text) && next)
    {
        const wing = wingForYear(next.year);
        const actions: ReceptionistAction[] = [{ kind: 'exhibit', exhibitId: next.id, label: `Ouvrir « ${next.title} »` }];
        if (wing) actions.push({ kind: 'wing', wingId: wing.id, label: `Aller à l’aile ${wing.from}–${wing.to}` });
        return {
            reply: `Je te conseille « ${next.title} » (${next.year}, ${FICTION_LABEL} · ${ROOM_LABELS[next.room]}) : ${next.summary}`,
            mood: 'wave',
            actions,
            suggestions: ['Que voir sur l’espace ?', 'Parle-moi du comptoir Litha'],
            source: 'local'
        };
    }

    // 11. Graceful in-character off-topic redirect
    const fallbackActions: ReceptionistAction[] = [];
    if (next) fallbackActions.push({ kind: 'exhibit', exhibitId: next.id, label: `Découvrir « ${next.title} »` });
    fallbackActions.push({ kind: 'command', command: 'start-tour', label: 'Commencer la visite guidée' });
    fallbackActions.push({ kind: 'route', path: '/expositions', label: 'Parcourir le catalogue' });

    return {
        reply: `Je suis MUSEA, la réceptionniste de MUSEA 2046 : je ne connais que nos quatre ailes et nos souvenirs imaginés de 2006 à 2046 ! Demande-moi une année, un thème (climat, santé, IA, espace, solidarité) ou laisse-moi lancer une visite.`,
        mood: 'curious',
        actions: fallbackActions,
        suggestions: ['Que voir sur le climat ?', 'Que voir sur l’espace ?', 'Comment fonctionne le musée ?'],
        source: 'local'
    };
}
