// The Hold'em's robots (openspec: card-games, Robots du Texas Hold'em): they decide on their seat's view (holdemView:
// their 2 cards, the board, the bets and the chips), never the others' cards.
// - Preflop: the strength of the 2 cards (Bill Chen's formula), the position, the players left, the raises faced;
//   a short stack (under 10 big blinds) goes all-in or folds.
// - After the flop: the chances to win (Monte Carlo: the hidden cards dealt many times, the hand played to the end),
//   against the pot odds (what to call / the pot once called): fold under, call over, bet or raise a strong hand, a
//   bluff now and then.
// Levels: « facile » (calls too much, mistakes, few bluffs), « moyen » (the odds and the chances, a little chance),
// « fort » (the opponents' hands guessed from their bets, varied sizes, bluffs where they work).
// The entry over ./holdem-ai/*: chen.ts (preflop strength), equity.ts (the chances to win, the reads, the draws),
// profiles.ts (how each level plays), spot.ts (the spot worked out once), preflop.ts and postflop.ts (the two
// decisions); here, the entry.
import { options, type Holdem, type Move } from './holdem.js';
import type { Level, Rng } from './ai-levels.js';
import { postflop } from './holdem-ai/postflop.js';
import { preflop } from './holdem-ai/preflop.js';
import { PROFILES, type Profile } from './holdem-ai/profiles.js';
import { spotOf } from './holdem-ai/spot.js';

export type { Level } from './ai-levels.js';
export { chen } from './holdem-ai/chen.js';

/** A robot's move on its seat's view (a legal one), at a level (or with a profile, to measure one). */
export function decide(v: Holdem, me: string, level: Level | Profile, rng: Rng = Math.random): Move {
  const P = typeof level === 'string' ? PROFILES[level] : level;
  const o = options(v, me);
  if (!o) return { act: 'fold' };
  const spot = spotOf(v, me, P, rng, o);
  if (rng() < P.mistake)
    return spot.owe === 0
      ? rng() < 0.3
        ? spot.raiseTo(spot.pot * 0.5)
        : { act: 'check' }
      : rng() < 0.6
        ? { act: 'call' }
        : { act: 'fold' };
  return v.street === 'preflop' ? preflop(spot) : postflop(spot);
}
