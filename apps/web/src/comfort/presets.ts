import type { AdaptMode } from '@musea/shared/adapt';
import type { Settings } from '../state/store';

// Comfort profiles of the Roue du Confort. Each one changes how the whole museum looks or reads.
// Settings changes are undone when the profile is turned off; text rewrites apply to plaques.

export const PRESET_IDS = ['contraste', 'dys', 'falc', 'audio', 'zen', 'grand'] as const;
export type PresetId = (typeof PRESET_IDS)[number];

export interface Preset {
    id: PresetId;
    label: string;
    /** Short label drawn on the wheel. */
    short: string;
    description: string;
    /** Museum settings applied while the profile is on. */
    settings: Partial<Settings>;
    /** How plaques are rewritten (by the AI, or locally when it is offline). */
    rewrite: AdaptMode | null;
    /** Slice colour; every colour keeps dark text above 7:1. */
    colour: string;
}

export const PRESETS: Record<PresetId, Preset> = {
    contraste: {
        id: 'contraste', label: 'Contraste élevé', short: 'CONTRASTE', colour: '#fff1d5', rewrite: null,
        settings: { highContrast: true },
        description: 'Couleurs franches, contours épais et focus très visible.'
    },
    dys: {
        id: 'dys', label: 'Lecture dys', short: 'DYS', colour: '#78f2eb', rewrite: 'puces',
        settings: {},
        description: 'Police très lisible, lettres, mots et lignes espacés, et l’essentiel de chaque plaque en points.'
    },
    falc: {
        id: 'falc', label: 'Facile à lire', short: 'FALC', colour: '#9ff0b8', rewrite: 'falc',
        settings: {},
        description: 'Les plaques réécrites en phrases courtes et en mots simples (« Facile à lire et à comprendre »).'
    },
    audio: {
        id: 'audio', label: 'Écoute d’abord', short: 'ÉCOUTE', colour: '#ffd38a', rewrite: 'audio',
        settings: {},
        description: 'Un script de narration pour chaque plaque, lu par la voix de ton appareil quand tu appuies sur « Écouter ».'
    },
    zen: {
        id: 'zen', label: 'Zen', short: 'ZEN', colour: '#c9b0ff', rewrite: 'puces',
        settings: { reducedEffects: true, reducedFlashes: true },
        description: 'Moins d’animations et de flashs, une mise en page aérée et l’essentiel d’abord.'
    },
    grand: {
        id: 'grand', label: 'Grand texte', short: 'GRAND', colour: '#ffb3c9', rewrite: null,
        settings: { textScale: 1.5 },
        description: 'Texte à 150 % et cibles plus grandes.'
    }
};

export type ComfortFont = 'atkinson' | 'opendyslexic';
export const FONT_LABELS: Record<ComfortFont, string> = { atkinson: 'Atkinson Hyperlegible', opendyslexic: 'OpenDyslexic' };
