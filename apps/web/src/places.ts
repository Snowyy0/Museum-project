import { WINGS, exhibitsInWing, exhibitPath, type WingId } from '@musea/shared';
import { catalogue } from '@musea/shared/content';

// Every interactive spot in the scenery has an HTML twin built from this list, so the walk is optional.

export type PlaceCommand = 'talk' | 'coffee' | 'start-tour' | 'terminal' | 'spin';
export type PlaceKind = 'door' | 'case' | 'terminal' | 'guide' | 'exit' | 'coffee' | 'roulette' | 'tour' | 'collections' | 'spin';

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
        ...WINGS.map((w, i): Place => ({
            id: `door-${w.id}`, kind: 'door', href: `/ailes/${w.id}`,
            label: `Porte ${i + 1} · ${w.from}–${w.to}`, detail: w.title
        })),
        { id: 'musea', kind: 'guide', command: 'talk', label: 'Parler à MUSEA', detail: 'Le guide holographique' },
        { id: 'tour', kind: 'tour', command: 'start-tour', label: 'Commencer la visite', detail: 'Borne des visites guidées' },
        { id: 'coffee', kind: 'coffee', command: 'coffee', label: 'Comptoir Litha', detail: 'Une pause café avec le conservateur' },
        { id: 'collections', kind: 'collections', href: '/collections', label: 'Vitrine des collections', detail: 'Souvenirs restaurés et cartes' },
        { id: 'roulette', kind: 'roulette', href: '/roulette', label: 'Salon des Probabilités', detail: 'Roulette française et Vrai ou Bluff' }
    ];
}

export function wingPlaces (wingId: WingId): Place[]
{
    return [
        ...exhibitsInWing(catalogue, wingId).map((e): Place => ({
            id: `case-${e.id}`, kind: 'case', href: exhibitPath(e.id), label: e.title, detail: `${e.year} · Souvenir imaginé`
        })),
        { id: 'terminal', kind: 'terminal', command: 'terminal', label: 'Terminal des années', detail: 'Filtrer l’aile par année' },
        { id: 'guide', kind: 'guide', command: 'talk', label: 'Parler à MUSEA', detail: 'Projecteur du guide' },
        { id: 'exit', kind: 'exit', href: '/', label: 'Retour au hall', detail: 'Sortie de l’aile' }
    ];
}

export function roulettePlaces (): Place[]
{
    return [
        { id: 'spin', kind: 'spin', command: 'spin', label: 'Lancer la bille', detail: 'Après avoir posé tes jetons sur le tapis' },
        { id: 'exit', kind: 'exit', href: '/', label: 'Retour au hall' }
    ];
}
