import { WINGS, exhibitsInWing, exhibitPath, type WingId } from '@musea/shared';
import { catalogue } from '@musea/shared/content';

// Every interactive spot in the scenery has an HTML twin built from this list, so the walk is optional.

export type PlaceCommand = 'talk' | 'reception' | 'coffee' | 'start-tour' | 'terminal' | 'spin' | 'retro-pc';
export type PlaceKind = 'door' | 'case' | 'terminal' | 'guide' | 'exit' | 'coffee' | 'roulette' | 'tour' | 'collections' | 'spin' | 'computer';

export interface Place {
    id: string;
    kind: PlaceKind;
    label: string;
    detail?: string;
    href?: string;
    command?: PlaceCommand;
}

export function lobbyPlaces (): Place[]
{
    return [
        { id: 'tour', kind: 'tour', command: 'start-tour', label: 'Commencer la visite', detail: 'Borne des visites guidées' },
        ...WINGS.map((w, i): Place => ({
            id: `door-${w.id}`, kind: 'door', href: `/ailes/${w.id}`,
            label: `Porte ${i + 1} · ${w.from}–${w.to}`, detail: w.title
        })),
        { id: 'musea', kind: 'guide', command: 'reception', label: 'Parler à MUSEA', detail: 'Accueil IA et conseils de visite' },
        { id: 'coffee', kind: 'coffee', command: 'coffee', label: 'Comptoir Litha', detail: 'Une pause café avec le conservateur' },
        { id: 'collections', kind: 'collections', href: '/collections', label: 'Vitrine des collections', detail: 'Souvenirs restaurés et cartes' },
        { id: 'roulette', kind: 'roulette', href: '/roulette', label: 'Roulette du Temps', detail: 'Roulette française : joue tes jetons Mémoire' }
    ];
}

export function wingPlaces (wingId: WingId): Place[]
{
    return [
        ...exhibitsInWing(catalogue, wingId).map((e): Place => ({
            id: `case-${e.id}`, kind: 'case', href: exhibitPath(e.id), label: e.title, detail: `${e.year} · Souvenir imaginé`
        })),
        ...(wingId === '2006-2015'
            ? [{ id: 'retro-pc', kind: 'computer' as const, command: 'retro-pc' as const, label: 'Ordinateur rétro (2006)', detail: 'D-Studio · Défis langage D (WASM)' }]
            : [{ id: 'terminal', kind: 'terminal' as const, command: 'terminal' as const, label: 'Terminal des années', detail: 'Filtrer l’aile par année' }]),
        { id: 'guide', kind: 'guide', command: 'talk', label: 'Parler à MUSEA', detail: 'Un conseil pour cette aile' },
        { id: 'exit', kind: 'exit', href: '/', label: 'Retour au hall', detail: 'Sortie de l’aile' }
    ];
}

export function roulettePlaces (): Place[]
{
    return [
        { id: 'spin', kind: 'spin', command: 'spin', label: 'Lancer la bille', detail: 'Joue les jetons posés sur le tapis' },
        { id: 'exit', kind: 'exit', href: '/', label: 'Retour au hall' }
    ];
}
