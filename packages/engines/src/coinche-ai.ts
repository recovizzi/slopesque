// The Coinche's robots (openspec: card-games, Robots de la Coinche): they decide on their seat's view (coincheView:
// their hand, the bidding, the cards played).
// - Memory: the cards fallen, the suits each player can no longer follow (and the trump he can't have).
// - Play by rules: the bidders draw the trumps with a master trump, everyone plays his master cards, loads the
//   partner's trick when it is sure (a 10, an Ace), wins cheaply when he can, gives the least otherwise.
// - Bids: the hand's strength for each trump (Jack and 9 of trump, length, Aces and protected 10s, belote), the
//   partner's bid supported (+10 an Ace or a top trump), a coinche when the defence holds the contract.
// - « fort »: the cards played by looking (the hidden cards dealt many times as they may be, the deal played to the
//   end by the rules, the card with the best outcome kept), the contract by playing the deal on hands drawn at random.
// Levels: « facile » (mistakes, bold or shy bids), « moyen » (the rules), « fort » (the simulations).
// The module is the entry over ./coinche-ai/*: base.ts (levels), memory.ts (what a robot remembers), rules.ts (play by
// rules), look.ts (play by looking), bidding.ts (strength, bids, coinche); here, the decision.
import type { CCard, Coinche, Say } from './coinche.js';
import type { Level, Rng } from './coinche-ai/base.js';
import { aiSay } from './coinche-ai/bidding.js';
import { playByLooking } from './coinche-ai/look.js';
import { remember } from './coinche-ai/memory.js';
import { playByRules } from './coinche-ai/rules.js';

export type { Level } from './coinche-ai/base.js';
export { strength } from './coinche-ai/bidding.js';

/** A robot's move on its seat's view: a word in the bidding, or a card. */
export function decide(
  c: Coinche,
  me: string,
  level: Level,
  rng: Rng = Math.random,
  how: { simulateBid?: boolean; look?: boolean; pct?: number } = {},
): { say: Say } | { play: CCard } {
  if (c.phase === 'bid') return { say: aiSay(c, me, level, rng, how.simulateBid ?? level === 'fort', how.pct) };
  const m = remember(c, me);
  return {
    play: (how.look ?? level === 'fort') ? playByLooking(m, rng) : playByRules(m, rng, level === 'facile' ? 0.25 : 0),
  };
}
