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
// profiles.ts (how each level plays); here, the decision.
import { options, pot, type Holdem, type Move } from './holdem.js';
import type { Level, Rng } from './ai-levels.js';
import { chen } from './holdem-ai/chen.js';
import { draws, equity, keeper } from './holdem-ai/equity.js';
import { PROFILES, type Profile } from './holdem-ai/profiles.js';

export { LEVELS, type Level } from './ai-levels.js';
export { chen } from './holdem-ai/chen.js';
export { equity } from './holdem-ai/equity.js';
export { PROFILES, type Profile } from './holdem-ai/profiles.js';

const round = (x: number, bb: number) => Math.max(bb, Math.round(x / (bb / 2)) * (bb / 2));

/** A robot's move on its seat's view (a legal one), at a level (or with a profile, to measure one). */
export function decide(v: Holdem, me: string, level: Level | Profile, rng: Rng = Math.random): Move {
  const P = typeof level === 'string' ? PROFILES[level] : level;
  const o = options(v, me);
  if (!o) return { act: 'fold' };
  const bet = v.bets[me] ?? 0,
    stack = v.stacks[me]!,
    owe = o.call,
    p = pot(v),
    odds = owe ? owe / (p + owe) : 0;
  const opp = v.inHand.filter(s => s !== me && !v.folded.includes(s));
  const bbs = (stack + bet) / v.bb;
  const raiseTo = (to: number): Move => {
    if (!o.raise) return owe ? { act: 'call' } : { act: 'check' };
    const t = Math.min(o.raise.max, Math.max(o.raise.min, round(to, v.bb)));
    if (t >= o.raise.max || t - bet > 0.45 * stack) return { act: 'allin' }; // most of the stack: all of it
    return { act: 'raise', to: t };
  };
  const callOr = (yes: boolean): Move => (owe === 0 ? { act: 'check' } : yes ? { act: 'call' } : { act: 'fold' });
  if (rng() < P.mistake)
    return owe === 0
      ? rng() < 0.3
        ? raiseTo(p * 0.5)
        : { act: 'check' }
      : rng() < 0.6
        ? { act: 'call' }
        : { act: 'fold' };

  if (v.street === 'preflop') {
    const [a, b] = v.holes[me]!;
    const c = chen(a!, b!) + (rng() - 0.5) * P.noise;
    const n = opp.length + 1,
      seats = v.inHand.length;
    const pos = (v.inHand.indexOf(me) - v.inHand.indexOf(v.button!) + seats) % seats; // 0: the button, 1: small blind…
    const late = pos === 0 || (seats > 3 && pos === seats - 1);
    const need = (base: number) => base + (n >= 6 ? 1 : n <= 3 ? -1.5 : 0) - (late ? 1 : 0);
    if (bbs <= 10 && P.pushFold) {
      // a short stack: all-in or fold
      if (c >= need(n <= 2 ? 5 : 7.5) - (bbs <= 5 ? 1.5 : 0)) return o.raise ? { act: 'allin' } : { act: 'call' };
      return callOr(false);
    }
    const raised = v.current > v.bb,
      big = v.current / v.bb;
    if (!raised) {
      if (c >= need(P.open))
        return raiseTo(v.bb * (3 + opp.filter(s => (v.bets[s] ?? 0) >= v.bb && s !== v.bbSeat).length));
      if (owe === 0) return { act: 'check' };
      return callOr(c >= need(P.limp) || (owe <= v.bb / 2 && c >= 5));
    }
    if (c >= (big > 12 ? 13 : 12) || (late && c >= 10 && rng() < P.light)) return raiseTo(v.current * 3);
    const callNeed =
      P.defend + (big > 8 ? 2 : big > 4 ? 1 : 0) + (owe > stack * 0.4 ? 2 : 0) - (P.pushFold && odds > 0.33 ? 1 : 0);
    return callOr(c >= callNeed);
  }

  // after the flop: the chances to win, the pot odds
  const eq = equity(v, me, P.iters, rng, P.ranges ? keeper(v, rng) : undefined) + (rng() - 0.5) * P.eqNoise;
  const many = opp.length,
    last = v.street === 'river',
    hu = many > 1 ? 1 : 0,
    draw = !last && draws(v.holes[me]!, v.board);
  if (owe === 0) {
    if (eq >= P.value[hu]!) {
      if (eq > 0.9 && !last && rng() < P.slow) return { act: 'check' }; // a slow play, sometimes
      return raiseTo(p * (P.size[0] + (eq > 0.8 ? P.size[1] : rng() * P.size[1])));
    }
    if (many <= 2 && rng() < P.bluff[hu]! + (draw ? P.drawBluff : 0))
      return raiseTo(p * (P.size[0] + rng() * P.size[1]));
    return { act: 'check' };
  }
  // facing a bet: a big bet means a strong hand more often than the random hands the count assumes
  const pressure = P.pressure + P.pressureBet * Math.min(1, owe / Math.max(1, p - owe));
  if (eq >= P.raise[hu]! && o.raise)
    return raiseTo(v.current + Math.max(v.minRaise, p * (P.size[0] + 0.15 + rng() * P.size[1])));
  if (draw && many === 1 && o.raise && rng() < P.semi) return raiseTo(v.current * 2.5); // a semi-bluff
  return callOr(eq + (draw ? P.implied : 0) >= odds + pressure);
}
