// Tarot robots, shared base: levels, card colours and points, the low / high pick.
import type { Suit } from '../deck.js';
import { halfPoints, type TCard } from '../tarot.js';

export type { Level, Rng } from '../ai-levels.js';
export type { Suit };
export type Color = Suit | 'T'; // a suit, or the trumps
export { SUITS } from '../tarot/cards.js'; // the Tarot pack's order
export const color = (c: TCard): Color | null => (c.kind === 'trump' ? 'T' : c.kind === 'suit' ? (c.s as Suit) : null);
export const isPetit = (c: TCard) => c.kind === 'trump' && c.r === 1;
export const is21 = (c: TCard) => c.kind === 'trump' && c.r === 21;
export const pts = (c: TCard) => halfPoints(c) / 2;

export const low = (cs: TCard[]) =>
  [...cs].sort(
    (a, b) => pts(a) - pts(b) || (a.kind === 'trump' ? 1 : 0) - (b.kind === 'trump' ? 1 : 0) || a.r - b.r,
  )[0]!;
export const high = (cs: TCard[]) => [...cs].sort((a, b) => pts(b) - pts(a) || b.r - a.r)[0]!;
