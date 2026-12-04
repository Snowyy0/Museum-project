import { sfx, tone } from '../sfx';

// Casino sounds, built on the museum's synthesizer (silent until the visitor turns sound on).
export const casinoSfx = {
    ...sfx,
    ballLand: (): void => { tone(180, 0, 0.08, 'triangle', 0.09); tone(1400, 0.02, 0.03, 'square', 0.03); },
    chip: (): void => { tone(2400, 0, 0.03, 'triangle', 0.05); tone(3100, 0.04, 0.03, 'triangle', 0.04); },
    flip: (): void => { tone(900, 0, 0.04, 'square', 0.03); tone(600, 0.05, 0.05, 'square', 0.03); },
    win: (): void => [659, 880].forEach((f, i) => tone(f, i * 0.1, 0.2, 'triangle', 0.07)),
    lose: (): void => [330, 247].forEach((f, i) => tone(f, i * 0.12, 0.25, 'triangle', 0.06)),
    jackpot: (): void => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.08, 0.18, 'square', 0.05))
};
