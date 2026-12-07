// What a Hold'em robot knows of the spot it decides in, worked out once: its view, its profile, its random source, the
// legal options, the stack and the bets, the pot odds, the opponents left, and the two ways to answer (raise, call or
// fold).
import type { Rng } from '../ai-levels.js';
import { pot, type Holdem, type Move, type Options } from '../holdem.js';
import type { Profile } from './profiles.js';

export interface Spot {
  v: Holdem;
  me: string;
  P: Profile;
  rng: Rng;
  o: Options;
  /** What I have bet this street. */
  bet: number;
  stack: number;
  /** What I owe to call. */
  owe: number;
  pot: number;
  /** What the call costs against what it wins: owe / (pot + owe). */
  odds: number;
  /** The opponents still in the hand. */
  opp: string[];
  /** My stack, with what I have bet, in big blinds. */
  bbs: number;
  /** A raise to about `to` (rounded, kept within the legal ones), all-in when it is most of the stack; a call or a
   *  check when no raise is allowed. */
  raiseTo: (to: number) => Move;
  /** Check when nothing is owed, else call or fold. */
  callOr: (yes: boolean) => Move;
}

const round = (x: number, bb: number) => Math.max(bb, Math.round(x / (bb / 2)) * (bb / 2));

export function spotOf(v: Holdem, me: string, P: Profile, rng: Rng, o: Options): Spot {
  const bet = v.bets[me] ?? 0,
    stack = v.stacks[me]!,
    owe = o.call,
    p = pot(v);
  const raiseTo = (to: number): Move => {
    if (!o.raise) return owe ? { act: 'call' } : { act: 'check' };
    const t = Math.min(o.raise.max, Math.max(o.raise.min, round(to, v.bb)));
    if (t >= o.raise.max || t - bet > 0.45 * stack) return { act: 'allin' }; // most of the stack: all of it
    return { act: 'raise', to: t };
  };
  return {
    v,
    me,
    P,
    rng,
    o,
    bet,
    stack,
    owe,
    pot: p,
    odds: owe ? owe / (p + owe) : 0,
    opp: v.inHand.filter(s => s !== me && !v.folded.includes(s)),
    bbs: (stack + bet) / v.bb,
    raiseTo,
    callOr: (yes: boolean): Move => (owe === 0 ? { act: 'check' } : yes ? { act: 'call' } : { act: 'fold' }),
  };
}
