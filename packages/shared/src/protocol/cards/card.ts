// What the card games' domain files have in common: a playing card, as every card game sends it (the engines' card:
// the same for the Trou du cul, the Hold'em and the Coinche), a game's entry at the table, the ways of dealing. Apart
// from table.ts, so that the games and the table do not import each other.
import type { Tdc } from '@slopesque/engines';

export type PlayingCard = Tdc.Card;

/** What each card game declares in its own domain file (tdc.ts, tarot.ts…): its key, its name (the server's notices,
 *  the interface's choices: CARD_GAME_NAMES), its numbers of seats (robots complete the free ones), its ranking's name
 *  (SCORE_NAMES), the side the turn passes to (its official rules: the next seat is on a player's left — clockwise —
 *  or on his right — counter-clockwise; openspec: fix-seating-order). */
export interface CardGameEntry {
  readonly key: string;
  readonly name: string;
  readonly players: readonly number[];
  readonly score: string;
  readonly direction: 'left' | 'right';
}

/** The ways of dealing (cards:set-deal-mode): « random » (the pack shuffled each deal) or « classic » (as at a table: the
 *  tricks gathered, cut, dealt by packets). A game that deals « à l'ancienne » declares the setting (`dealMode`). */
export const DEAL_MODES = ['random', 'classic'] as const;
export type DealMode = (typeof DEAL_MODES)[number];
