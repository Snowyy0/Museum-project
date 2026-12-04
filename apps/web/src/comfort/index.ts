// Comfort module: accessibility and reading profiles for the whole museum, chosen directly or by
// the Roue du Confort (casino module). The AI rewrites plaques through POST /api/adapt.
import '@fontsource/atkinson-hyperlegible/latin-400.css';
import '@fontsource/atkinson-hyperlegible/latin-700.css';
import '@fontsource/opendyslexic/latin-400.css';
import './comfort.css';

export { PRESETS, PRESET_IDS, FONT_LABELS, type PresetId, type Preset, type ComfortFont } from './presets';
export { useComfort, comfort, applyPreset, clearPreset, setComfortFont } from './state';
export { nudges, weights, probabilities, slices, drawPreset, landingRotation, type Signals, type Slice } from './wheel';
export { ComfortText } from './ComfortText';
export { useComfortDocument, ComfortBadge } from './Comfort';
