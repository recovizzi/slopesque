// The card games' registry: each game's entry (its folder's game.tsx, the contract of game.ts), one line each. A new
// game: its folder, and its line here (its order: the protocol's, CARD_GAMES). The common table reads its games from
// here only.
import type { CardGameKey } from '@slopesque/shared';
import { COINCHE_GAME } from './coinche/game';
import type { CardGames, CardGameUi } from './game';
import { HOLDEM_GAME } from './holdem/game';
import { TAROT_GAME } from './tarot/game';
import { TDC_GAME } from './tdc/game';

export const CARD_UI: CardGames = {
  tdc: TDC_GAME,
  tarot: TAROT_GAME,
  holdem: HOLDEM_GAME,
  coinche: COINCHE_GAME,
};

/** A game's entry. */
export const cardGame = <K extends CardGameKey>(k: K): CardGameUi<K> => CARD_UI[k];
