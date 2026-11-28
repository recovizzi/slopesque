// La Coinche (belote coinchée), played by the server (openspec: card-games, Coinche; plan-slopesque-v1 decision 22):
// 4 seats in two teams facing each other (seats 0 and 2, 1 and 3), 32 cards, a game up to a target. A deal: 8 cards
// each; the bidding (80 … 160 by 10 with a trump suit, or capot; coinche ×2 by an opponent in turn, which ends the
// bidding, then surcoinche ×4 by the bidders); the tricks (follow; on a trump lead, go higher if possible; without the
// suit, trump unless the partner is master; over an opponent's trump, overtrump if possible, else a lower trump);
// the count (trump J 20, 9 14, A 11, 10 10, K 4, Q 3; plain A 11, 10 10, K 4, Q 3, J 2; the last trick 10; all the
// tricks 250; belote 20 to its team), the contract made with the bid and 82 at least. Two more contracts: « sans
// atout » (no trump: A 19, 10 10, K 4, Q 3, J 2; follow, else free) and « tout atout » (every suit a trump: J 14, 9 9,
// A 6, 10 5, K 3, Q 1; follow and go higher, else free); 162 each, no belote. The robots play on what their
// seat may see (coincheView).
// The module is a barrel over ./coinche/*: types.ts (types, suits, trumps), cards.ts (deck, strength, points, names,
// hand order), seats.ts (teams, turns), game.ts (deal, bidding), play.ts (legal cards, tricks), score.ts (the count),
// view.ts (a seat's view).
export type { DealMode, CCard, CPlay, Trump, Speech, Say, Contract, DealResult, Coinche } from './coinche/types.js';
export {
  CAPOT,
  VALUES,
  TARGETS,
  SUITS,
  SUIT_NAME,
  SUIT_SIGN,
  TRUMPS,
  TRUMP_NAME,
  isSuit,
  isTrump,
} from './coinche/types.js';
export {
  deck,
  card,
  power,
  points,
  rankLabel,
  rankName,
  cardName,
  trumpLabel,
  contractName,
  suitOrder,
  sortHand,
} from './coinche/cards.js';
export { team, partnerOf } from './coinche/seats.js';
export { newGame, dealHand, allTricks, options, bid } from './coinche/game.js';
export { winner, legal, play } from './coinche/play.js';
export { round10, needOf, margin, scoreParts, passedOut, type ScorePart } from './coinche/score.js';
export { coincheView } from './coinche/view.js';
