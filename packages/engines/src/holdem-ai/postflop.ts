// Hold'em robots: the decision after the flop, from the chances to win (Monte Carlo, the opponents' hands guessed from
// their bets at « fort ») against the pot odds.
import type { Move } from '../holdem.js';
import { draws, equity, keeper } from './equity.js';
import type { Spot } from './spot.js';

export function postflop(s: Spot): Move {
  const { v, me, P, rng, o, owe, pot: p, odds, opp, raiseTo, callOr } = s;
  const eq = equity(v, me, P.iters, rng, P.ranges ? keeper(v, rng) : undefined) + (rng() - 0.5) * P.eqNoise;
  const many = opp.length,
    last = v.street === 'river',
    crowd = many > 1 ? 1 : 0, // the profile's pair of numbers: heads-up (0), several opponents (1)
    draw = !last && draws(v.holes[me]!, v.board);
  if (owe === 0) {
    if (eq >= P.value[crowd]!) {
      if (eq > 0.9 && !last && rng() < P.slow) return { act: 'check' }; // a slow play, sometimes
      return raiseTo(p * (P.size[0] + (eq > 0.8 ? P.size[1] : rng() * P.size[1])));
    }
    if (many <= 2 && rng() < P.bluff[crowd]! + (draw ? P.drawBluff : 0))
      return raiseTo(p * (P.size[0] + rng() * P.size[1]));
    return { act: 'check' };
  }
  // facing a bet: a big bet means a strong hand more often than the random hands the count assumes
  const pressure = P.pressure + P.pressureBet * Math.min(1, owe / Math.max(1, p - owe));
  if (eq >= P.raise[crowd]! && o.raise)
    return raiseTo(v.current + Math.max(v.minRaise, p * (P.size[0] + 0.15 + rng() * P.size[1])));
  if (draw && many === 1 && o.raise && rng() < P.semi) return raiseTo(v.current * 2.5); // a semi-bluff
  return callOr(eq + (draw ? P.implied : 0) >= odds + pressure);
}
