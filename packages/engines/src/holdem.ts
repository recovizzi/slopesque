// Texas Hold'em, No Limit, played by the server as a tournament of fictional chips (openspec: card-games, Texas
// Hold'em; plan-slopesque-v1 decision 21). Rules of the Poker TDA: a button, the small and the big blind, 2 hidden
// cards each, four betting rounds (preflop, flop, turn, river); a raise at least the largest prior bet or raise of the
// round, an all-in for less doesn't reopen the betting for those who acted; side pots; the bet nobody called comes
// back; heads-up, the button is the small blind (first preflop, last after); the best 5 of 7 cards wins, the odd chip
// to the first winner left of the button. The blinds rise every N hands; a player without chips is out; the last one
// with chips wins. The robots play on what their seat may see (holdemView).
// The module is a barrel over ./holdem/*: types.ts, chips.ts (constants, chips), cards.ts (names, evaluator), seats.ts
// (who is in), game.ts (the flow), showdown.ts (pots, awards, the end), view.ts (a seat's view).
export type {
  HCard,
  Street,
  Act,
  Move,
  Settings,
  Award,
  HandResult,
  LogLine,
  Holdem,
  HoldemView,
} from './holdem/types.js';
export {
  STACKS,
  EVERY,
  DEFAULT_SETTINGS,
  BLINDS,
  MAX_SEATS,
  CHIP_VALUES,
  UNIT,
  chipsOf,
  rackOf,
} from './holdem/chips.js';
export {
  deck,
  card,
  rankLabel,
  rankName,
  SUIT_NAME,
  cardName,
  HAND_NAMES,
  evaluate,
  handName,
  type Eval,
} from './holdem/cards.js';
export { alive, active, pot } from './holdem/seats.js';
export { newGame, dealHand, options, act, type Options } from './holdem/game.js';
export { pots, finish } from './holdem/showdown.js';
export { placePoints, holdemView } from './holdem/view.js';
