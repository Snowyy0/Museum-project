// French strings drawn on the canvas. Kept out of the scene code so the layout never depends on
// a particular wording: every canvas text sizes to its content.
export const STR = {
    interactKey: 'E',
    lobbyTitle: 'MUSEA 2046',
    lobbyYears: '2006 — 2046',
    hall: 'HALL',
    salon: 'SALON DES PROBABILITÉS',
    tokens: 'JETONS',
    croupier: 'LE CROUPIER',
    salonKeys: 'ESPACE : ROUE\nN : DONNE\nV : VRAI\nB : BLUFF',
    jackpot: (range: string): string => `BRELAN ${range} !\nJACKPOT +1 JETON`,
    plusToken: '+1 JETON',
    minusToken: '-1 JETON',
    restored: 'RESTAURÉ',
    truth: 'VRAI',
    bluff: 'BLUFF',
    won: 'GAGNÉ',
    lost: 'PERDU',
    legendaryPop: 'LÉGENDAIRE !',
    rarity: { commune: 'COMMUNE', rare: 'RARE', legendaire: 'LÉGENDAIRE' }
} as const;
