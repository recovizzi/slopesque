// Tarot robots, bidding: hand strength, bids, call, écart, poignées and chelem announcements.
import {
  bidsFor,
  callable,
  canDiscard,
  ecartSize,
  handfulLevels,
  handfulSizes,
  type Bid,
  type TCard,
  type Tarot,
} from '../tarot.js';
import { SUITS, is21, isPetit, pts, type Level, type Rng } from './base.js';

/** A hand's strength by the usual count (bouts, trumps, Kings, long suits, cuts). */
export function strength(hand: TCard[]) {
  const trumps = hand.filter(c => c.kind === 'trump'),
    n = trumps.length;
  let s = n * 2 + trumps.filter(c => c.r >= 16).length;
  if (trumps.some(is21)) s += 10;
  if (hand.some(c => c.kind === 'excuse')) s += 8;
  if (trumps.some(isPetit)) s += n >= 5 ? 8 : 4;
  for (const su of SUITS) {
    const cs = hand.filter(c => c.s === su),
      has = (r: number) => cs.some(c => c.r === r);
    if (has(14)) s += has(13) ? 9 : 6;
    else if (has(13)) s += 3;
    if (cs.length >= 5) s += cs.length === 5 ? 5 : 7;
    if (!cs.length) s += 5; // a cut
  }
  return s;
}

const NOISE: Record<Level, number> = { facile: 10, moyen: 3, fort: 1 }; // facile: erratic bids (sometimes too bold)
export function aiBid(t: Tarot, me: string, level: Level, rng: Rng): Bid {
  // thresholds from the strength of random hands (2 000 deals: at 4, the best hand of the table is 40 at the median,
  // 52 in 5 % of deals): someone takes in about 4 deals out of 5, a Garde sans is rare, a Garde contre rarer
  const five = t.seats.length === 5,
    shift = five ? -6 : 0;
  const s = strength(t.hands[me] ?? []) + (rng() * 2 - 1) * NOISE[level];
  const want: Bid =
    s >= 64 + shift
      ? 'contre'
      : s >= 56 + shift
        ? 'sans'
        : s >= 44 + shift
          ? 'garde'
          : s >= 34 + shift
            ? 'prise'
            : 'pass';
  return bidsFor(t).includes(want) ? want : 'pass';
}

/** At 5: a King (Queen…) in a suit where I hold the cards under it, not my own. */
export function aiCall(t: Tarot): string {
  const h = t.hands[t.taker!] ?? [],
    len = (s?: string) => h.filter(c => c.s === s).length;
  const below = (c: TCard) => h.filter(x => x.s === c.s && x.r >= 11).length;
  return [...callable(t)].sort(
    (a, b) =>
      Number(h.some(x => x.id === a.id)) - Number(h.some(x => x.id === b.id)) ||
      below(b) - below(a) ||
      len(b.s) - len(a.s),
  )[0]!.id;
}

/** The écart: cuts first (the shortest suits emptied), the points that are safe there (Queens, Cavaliers), never a
 *  King or a bout, a trump only when nothing else may go. */
export function aiDiscard(t: Tarot): TCard[] {
  const h = t.hands[t.taker!] ?? [],
    len = (s?: string) => h.filter(c => c.s === s && c.kind === 'suit').length;
  const kings = (s?: string) => h.some(c => c.s === s && c.r === 14);
  return h
    .filter(c => canDiscard(t, c))
    .sort(
      (a, b) =>
        (a.kind === 'trump' ? 1 : 0) - (b.kind === 'trump' ? 1 : 0) ||
        Number(kings(a.s)) - Number(kings(b.s)) ||
        len(a.s) - len(b.s) ||
        pts(b) - pts(a),
    )
    .slice(0, ecartSize(t));
}

/** A poignée before my first card: the taker shows his (it counts for the winners); a defender sometimes. */
export function aiHandful(t: Tarot, me: string, level: Level, rng: Rng): 1 | 2 | 3 | null {
  const lv = handfulLevels(t, me);
  if (!lv.length) return null;
  const top = lv[lv.length - 1]!;
  if (me === t.taker || me === t.partner) return level === 'facile' && rng() < 0.4 ? null : top;
  return rng() < (level === 'facile' ? 0.3 : 0.5) ? top : null;
}

/** A chelem: only a hand that can't lose a trick (nearly all the trumps, the 21 and the Excuse, Kings or cuts). */
export function aiChelem(t: Tarot, me: string, level: Level): boolean {
  if (level === 'facile' || me !== t.taker) return false;
  const h = t.hands[me] ?? [],
    trumps = h.filter(c => c.kind === 'trump');
  const loose = h.filter(c => c.kind === 'suit' && c.r !== 14).length;
  return (
    trumps.some(is21) &&
    h.some(c => c.kind === 'excuse') &&
    trumps.length >= handfulSizes(t.seats.length)[2]! &&
    loose === 0
  );
}
