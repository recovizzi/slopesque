// Hold'em robots: the preflop strength of 2 cards (Bill Chen's formula).
import type { HCard } from '../holdem.js';

/** Bill Chen's points for 2 cards (−1 … 20): the highest card, pairs doubled, suited +2, gaps, small connectors +1. */
export function chen(a: HCard, b: HCard) {
  const hi = Math.max(a.r, b.r),
    lo = Math.min(a.r, b.r);
  const base = (r: number) => (r === 14 ? 10 : r === 13 ? 8 : r === 12 ? 7 : r === 11 ? 6 : r / 2);
  if (hi === lo) return Math.max(5, base(hi) * 2) + (hi === 5 ? 1 : 0);
  let p = base(hi) + (a.s === b.s ? 2 : 0);
  const gap = hi - lo - 1;
  p -= gap === 0 ? 0 : gap === 1 ? 1 : gap === 2 ? 2 : gap === 3 ? 4 : 5;
  if (gap <= 1 && hi < 12) p += 1;
  return Math.ceil(p);
}
