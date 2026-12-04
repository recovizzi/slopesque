// French Tarot at 4 or 5 players (FFT rules), played by the server: 78 cards — 4 suits of 14 (1 … 10, Valet, Cavalier,
// Dame, Roi), 21 trumps (atouts) and the Excuse. A deal at 4: 18 cards each, a chien of 6; at 5: 15 each, a chien of 3,
// and the taker calls a King (a Queen if he has the 4 Kings, a Cavalier if the 4 Queens too) before the chien: its
// holder is his secret partner, known when the card is played (called himself, or the card in the chien: alone, ×4;
// else taker ×2, partner ×1, each defender −1). Bids (Prise ×1, Garde ×2, Garde sans
// ×4, Garde contre ×6), the taker's écart (no King, no bout), tricks (follow suit; else trump, overtrumping if
// possible; on a trump lead, a higher trump if possible), then the count: the bouts (1, 21, Excuse) in the taker's
// tricks set the points to make (56 / 51 / 41 / 36 out of 91); score = (25 + |difference|) × the contract; the taker
// gets it 3 times, each defender once (or the opposite). The Excuse stays with its camp, a half point given in
// exchange; played to the last trick (no chelem), it changes camp. Petit au bout, poignées and chelem: the V1
// (card-games spec).
// The robots are simple; they play on what their seat may see (tarotView): at 5 they don't « know » the partner.
// The module is a barrel over ./tarot/*: cards.ts (types, deck, points), deal.ts (deal, bids, call, poignées),
// score.ts (the count), play.ts (écart, legal cards, tricks), bots.ts (robots), view.ts (a seat's view).
export type { TCard, Bid, DogFate, TPlay, TResult, Tarot } from './tarot/cards.js';
export {
  BIDS,
  NEED,
  handfulSizes,
  handfulCards,
  HANDFUL_POINTS,
  CHELEM,
  HANDFUL_NAMES,
  isBout,
  halfPoints,
  points,
  suitLabel,
  cardName,
  deck,
  sortHand,
} from './tarot/cards.js';
export { deal, bidsFor, bid, handfulLevels, declareHandful, announceChelem, callable, call } from './tarot/deal.js';
export { ecartSize, canDiscard, discard, legal, winner, play } from './tarot/play.js';
export { botBid, botCall, botDiscard, botPlay } from './tarot/bots.js';
export { scoreSteps, markShares } from './tarot/score.js';
export { tarotView } from './tarot/view.js';
