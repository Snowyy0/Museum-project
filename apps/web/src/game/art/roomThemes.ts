import type { WingId } from '@musea/shared';

export type DisplayKind = 'painting' | 'statue' | 'showcase' | 'bell-jar' | 'orrery';

export interface DisplaySpec {
    kind: DisplayKind;
    /** Offset above `bottom.y` (the front corner of the 2×2 isometric slot) where the exhibit art is centered. */
    artOffsetY: number;
    /** Gentle vertical float amplitude (0 for mounted paintings and grounded statues). */
    floatAmp: number;
    /** Whether the display has an animated glass glint overlay. */
    hasGlint: boolean;
    /** Scale of the exhibit art sprite inside the display. */
    artScale: number;
    /** Tint of the restoration halo behind/over the exhibit. */
    glowOffsetY: number;
}

export interface RoomTheme {
    id: WingId;
    eraName: string;
    backdrop: string;
    wallRight: string;
    wallRightMotif: string;
    wallLeft: string;
    wallLeftMotif: string;
    wainscotRight: string;
    wainscotLeft: string;
    wainscotPanelRight: string;
    wainscotPanelLeft: string;
    railRight: string;
    railLeft: string;
    corniceRight: string;
    corniceLeft: string;
    pillar: string;
    pillarHighlight: string;
    floorA: string;
    floorB: string;
    inlay: string;
    floorEdge: string;
    trimGlow: string;
    trimGlowHex: number;
    signOuter: number;
    signInner: number;
    signBorder: number;
    signText: string;
    hallOuter: number;
    hallInner: number;
    hallText: string;
    sconceGlowHex: number;
    sconceGlowAlpha: number;
    particleTints: number[];
    particleSpeedY: { min: number; max: number };
    particleFreq: number;
    screenFrame: string;
    screenBg: string;
    exitOuter: string;
    exitInner: string;
    exitBack: string;
    exitCurtain: string;
    exitStep: string;
    /** Fallback display cycle when extra exhibits beyond the curated 12 are injected. */
    fallbackOrder: readonly DisplayKind[];
}

export const DISPLAY_SPECS: Record<DisplayKind, DisplaySpec> = {
    painting: {
        kind: 'painting',
        artOffsetY: 54,
        floatAmp: 0,
        hasGlint: false,
        artScale: 1,
        glowOffsetY: 0
    },
    statue: {
        kind: 'statue',
        artOffsetY: 50,
        floatAmp: 0,
        hasGlint: false,
        artScale: 1.05,
        glowOffsetY: 4
    },
    showcase: {
        kind: 'showcase',
        artOffsetY: 48,
        floatAmp: 2.5,
        hasGlint: true,
        artScale: 1,
        glowOffsetY: 6
    },
    'bell-jar': {
        kind: 'bell-jar',
        artOffsetY: 47,
        floatAmp: 2,
        hasGlint: true,
        artScale: 1,
        glowOffsetY: 5
    },
    orrery: {
        kind: 'orrery',
        artOffsetY: 51,
        floatAmp: 3,
        hasGlint: false,
        artScale: 1,
        glowOffsetY: 2
    }
};

/**
 * Maps each curated exhibit `art` key to its museum presentation style, giving every wing a true
 * museum mix of framed paintings, pedestal statues, glass cloches, orreries, and display showcases.
 */
const EXHIBIT_DISPLAYS: Record<string, DisplayKind> = {
    // 2006–2015 · L'Atelier Connecté (vintage brick-and-oak museum)
    hand: 'statue',
    fountain: 'painting',
    radio: 'showcase',
    // 2016–2025 · Galerie Contemporaine (clean concrete, birch & glass)
    solar: 'showcase',
    signs: 'painting',
    vial: 'bell-jar',
    // 2026–2035 · Conservatoire Bio-Solarpunk (living architecture & botanical tech)
    chip: 'bell-jar',
    bench: 'statue',
    station: 'orrery',
    // 2036–2046 · Observatoire Céleste (Art-Deco obsidian & gold starlight hall)
    archive: 'painting',
    city: 'statue',
    probe: 'showcase'
};

export function displayKindFor (art: string, wingId: WingId, slotIndex: number): DisplayKind
{
    if (Object.prototype.hasOwnProperty.call(EXHIBIT_DISPLAYS, art))
    {
        return EXHIBIT_DISPLAYS[art];
    }
    const order = ROOM_THEMES[wingId].fallbackOrder;
    return order[slotIndex % order.length];
}

export function displayTextureKey (wingId: WingId, kind: DisplayKind, layer: 'back' | 'front' | 'glint'): string
{
    return `display-${wingId}-${kind}-${layer}`;
}

export const ROOM_THEMES: Record<WingId, RoomTheme> = {
    '2006-2015': {
        id: '2006-2015',
        eraName: 'Atelier Connecté',
        backdrop: '#110a08',
        wallRight: '#362324',
        wallRightMotif: '#472f2f',
        wallLeft: '#2c1c1d',
        wallLeftMotif: '#3b2627',
        wainscotRight: '#4f2f1e',
        wainscotLeft: '#3f2416',
        wainscotPanelRight: '#633c26',
        wainscotPanelLeft: '#4e2d1c',
        railRight: '#c89752',
        railLeft: '#a67b3e',
        corniceRight: '#5a3623',
        corniceLeft: '#47291a',
        pillar: '#573726',
        pillarHighlight: '#724a34',
        floorA: '#5f3f2a',
        floorB: '#4e3221',
        inlay: '#d4a254',
        floorEdge: '#2e1b11',
        trimGlow: '#ffb95c',
        trimGlowHex: 0xffb95c,
        signOuter: 0xc89752,
        signInner: 0x2c1711,
        signBorder: 0xffd38a,
        signText: '#ffd38a',
        hallOuter: 0xc89752,
        hallInner: 0x24130f,
        hallText: '#fff1d5',
        sconceGlowHex: 0xffc670,
        sconceGlowAlpha: 0.62,
        particleTints: [0xffd38a, 0xffb35c],
        particleSpeedY: { min: -3.5, max: -1 },
        particleFreq: 280,
        screenFrame: '#453c35',
        screenBg: '#101824',
        exitOuter: '#c89752',
        exitInner: '#ffd38a',
        exitBack: '#2d0f13',
        exitCurtain: '#7a1f2b',
        exitStep: '#b24b52',
        fallbackOrder: ['statue', 'painting', 'showcase']
    },
    '2016-2025': {
        id: '2016-2025',
        eraName: 'Galerie Contemporaine',
        backdrop: '#0c1015',
        wallRight: '#323b45',
        wallRightMotif: '#3e4955',
        wallLeft: '#283039',
        wallLeftMotif: '#333d48',
        wainscotRight: '#8c6e4c',
        wainscotLeft: '#73593c',
        wainscotPanelRight: '#a88760',
        wainscotPanelLeft: '#896c4b',
        railRight: '#bcc8d4',
        railLeft: '#96a5b3',
        corniceRight: '#46525e',
        corniceLeft: '#37414c',
        pillar: '#4b5763',
        pillarHighlight: '#677685',
        floorA: '#3f4852',
        floorB: '#363e47',
        inlay: '#5fd3c4',
        floorEdge: '#1e242b',
        trimGlow: '#5fd3c4',
        trimGlowHex: 0x5fd3c4,
        signOuter: 0xbcc8d4,
        signInner: 0x182028,
        signBorder: 0x5fd3c4,
        signText: '#e6f7f5',
        hallOuter: 0xbcc8d4,
        hallInner: 0x182028,
        hallText: '#e6f7f5',
        sconceGlowHex: 0xdff7f5,
        sconceGlowAlpha: 0.5,
        particleTints: [0xdff7f5, 0x5fd3c4],
        particleSpeedY: { min: -2.5, max: -0.8 },
        particleFreq: 420,
        screenFrame: '#191e24',
        screenBg: '#091a20',
        exitOuter: '#bcc8d4',
        exitInner: '#5fd3c4',
        exitBack: '#12242c',
        exitCurtain: '#1f4954',
        exitStep: '#5fd3c4',
        fallbackOrder: ['showcase', 'painting', 'bell-jar']
    },
    '2026-2035': {
        id: '2026-2035',
        eraName: 'Conservatoire Bio-Solarpunk',
        backdrop: '#090e0e',
        wallRight: '#1f2f30',
        wallRightMotif: '#2a4141',
        wallLeft: '#182628',
        wallLeftMotif: '#223537',
        wainscotRight: '#4f4a3c',
        wainscotLeft: '#403c30',
        wainscotPanelRight: '#31543d',
        wainscotPanelLeft: '#264331',
        railRight: '#b48cff',
        railLeft: '#8f6cd4',
        corniceRight: '#3c5243',
        corniceLeft: '#2f4236',
        pillar: '#4b473b',
        pillarHighlight: '#6b6554',
        floorA: '#2c3a39',
        floorB: '#243030',
        inlay: '#9ff0b8',
        floorEdge: '#15201e',
        trimGlow: '#b48cff',
        trimGlowHex: 0xb48cff,
        signOuter: 0x8f9c74,
        signInner: 0x182224,
        signBorder: 0xb48cff,
        signText: '#e4d8ff',
        hallOuter: 0x8f9c74,
        hallInner: 0x162022,
        hallText: '#e9ffe8',
        sconceGlowHex: 0xcbb0ff,
        sconceGlowAlpha: 0.58,
        particleTints: [0xb48cff, 0x9ff0b8, 0xffe49e],
        particleSpeedY: { min: -5.5, max: -1.5 },
        particleFreq: 210,
        screenFrame: '#3c5243',
        screenBg: '#0b1c1c',
        exitOuter: '#8d9b72',
        exitInner: '#b48cff',
        exitBack: '#15231f',
        exitCurtain: '#2c5442',
        exitStep: '#9ff0b8',
        fallbackOrder: ['bell-jar', 'statue', 'orrery']
    },
    '2036-2046': {
        id: '2036-2046',
        eraName: 'Observatoire Céleste',
        backdrop: '#060812',
        wallRight: '#141c38',
        wallRightMotif: '#1e2a50',
        wallLeft: '#0f152c',
        wallLeftMotif: '#182242',
        wainscotRight: '#1b2038',
        wainscotLeft: '#14182c',
        wainscotPanelRight: '#242c4c',
        wainscotPanelLeft: '#1c233e',
        railRight: '#f0c060',
        railLeft: '#c69942',
        corniceRight: '#2a3357',
        corniceLeft: '#202744',
        pillar: '#1f2744',
        pillarHighlight: '#384673',
        floorA: '#1a2442',
        floorB: '#141c35',
        inlay: '#f0c060',
        floorEdge: '#0b1020',
        trimGlow: '#f0c060',
        trimGlowHex: 0xf0c060,
        signOuter: 0xf0c060,
        signInner: 0x10162d,
        signBorder: 0xffe7a8,
        signText: '#ffe7a8',
        hallOuter: 0xf0c060,
        hallInner: 0x10162d,
        hallText: '#ffe7a8',
        sconceGlowHex: 0xf5cc72,
        sconceGlowAlpha: 0.6,
        particleTints: [0xf0c060, 0xffe7a8, 0x8fd6ff],
        particleSpeedY: { min: -6, max: -2 },
        particleFreq: 220,
        screenFrame: '#c89b44',
        screenBg: '#060c1f',
        exitOuter: '#f0c060',
        exitInner: '#ffe7a8',
        exitBack: '#0a1026',
        exitCurtain: '#203363',
        exitStep: '#f0c060',
        fallbackOrder: ['painting', 'statue', 'showcase']
    }
};
