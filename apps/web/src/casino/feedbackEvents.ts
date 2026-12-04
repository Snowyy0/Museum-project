import { casinoSfx as sfx } from './sound';
import { casinoBus } from './bus';

// Casino feedback events and their tiers (.agents/skills/game-feel). No Phaser here: the HTML table
// and the spin flow request feedback; the scene plays it through feel.ts.

export type Tier = 'small' | 'medium' | 'large';

export type FeedbackEvent =
    | 'tick' | 'chip' | 'card_dealt' | 'error' | 'ball_landed'                       // small
    | 'card_revealed' | 'bluff_won' | 'bluff_lost' | 'payout'                         // medium
    | 'card_legendary' | 'jackpot';                                                  // large: finishing a round

export const TIER_OF: Record<FeedbackEvent, Tier> = {
    tick: 'small', chip: 'small', card_dealt: 'small', error: 'small', ball_landed: 'small',
    card_revealed: 'medium', bluff_won: 'medium', bluff_lost: 'medium', payout: 'medium',
    card_legendary: 'large', jackpot: 'large'
};

export const SOUND: Record<FeedbackEvent, (() => void) | null> = {
    tick: sfx.tick, chip: sfx.chip, card_dealt: sfx.flip, error: sfx.error, ball_landed: sfx.ballLand,
    card_revealed: sfx.reveal, bluff_won: sfx.win, bluff_lost: sfx.lose, payout: sfx.win,
    card_legendary: sfx.reveal, jackpot: sfx.jackpot
};

// Small events that only make a sound: the routine ones (skill: "footsteps get the small tier or nothing").
export const SOUND_ONLY = new Set<FeedbackEvent>(['tick', 'chip', 'card_dealt', 'error', 'ball_landed']);

/** From the HTML table: ask the casino scene to play an event's feedback (sound only if it is not shown). */
export function requestFeedback (event: FeedbackEvent): void
{
    if (casinoBus.listening('feedback')) casinoBus.emit('feedback', event);
    else SOUND[event]?.();
}
