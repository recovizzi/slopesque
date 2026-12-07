// Hold'em robots: the decision before the flop, from the strength of the two cards (Chen), the position, the players
// left and the raises faced.
import type { Move } from '../holdem.js';
import { chen } from './chen.js';
import type { Spot } from './spot.js';

export function preflop(s: Spot): Move {
  const { v, me, P, rng, o, owe, stack, odds, bbs, opp, raiseTo, callOr } = s;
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
      return raiseTo(v.bb * (3 + opp.filter(x => (v.bets[x] ?? 0) >= v.bb && x !== v.bbSeat).length));
    if (owe === 0) return { act: 'check' };
    return callOr(c >= need(P.limp) || (owe <= v.bb / 2 && c >= 5));
  }
  if (c >= (big > 12 ? 13 : 12) || (late && c >= 10 && rng() < P.light)) return raiseTo(v.current * 3);
  const callNeed =
    P.defend + (big > 8 ? 2 : big > 4 ? 1 : 0) + (owe > stack * 0.4 ? 2 : 0) - (P.pushFold && odds > 0.33 ? 1 : 0);
  return callOr(c >= callNeed);
}
