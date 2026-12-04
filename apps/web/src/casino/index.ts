// Casino module (R6): the Roulette du Temps, a real single-zero French roulette, with Le Croupier
// (an AI that learns the visitor's tastes) and « Vrai ou Bluff ? ». See README.md for the contract.
//
// Page side: no Phaser here, so HTML-only pages never download the game engine.
// The scene and its textures are exported from ./stage, which only the lazily loaded game imports.

export { CasinoPanel } from './ui/CasinoPanel';
export { CasinoKeys } from './ui/CasinoKeys';
export { spinRoulette } from './spin';
export { useCasinoReading, signal as casinoSignal } from './state';
