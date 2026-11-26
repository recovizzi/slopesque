// Tarot robots, shared base: levels, card colours and points, the low / high pick.
import { halfPoints, type TCard } from '../tarot.js';

export type Level = 'facile' | 'moyen' | 'fort';
export const LEVELS: Record<Level, string> = { facile: 'Facile', moyen: 'Moyen', fort: 'Fort' };
export type Rng = () => number;
export type Suit = 'S' | 'H' | 'C' | 'D';
export type Color = Suit | 'T'; // a suit, or the trumps
export const SUITS: Suit[] = ['S', 'H', 'C', 'D'];
export const color = (c: TCard): Color | null => (c.kind === 'trump' ? 'T' : c.kind === 'suit' ? (c.s as Suit) : null);
export const isPetit = (c: TCard) => c.kind === 'trump' && c.r === 1;
export const is21 = (c: TCard) => c.kind === 'trump' && c.r === 21;
export const pts = (c: TCard) => halfPoints(c) / 2;

export const low = (cs: TCard[]) =>
  [...cs].sort(
    (a, b) => pts(a) - pts(b) || (a.kind === 'trump' ? 1 : 0) - (b.kind === 'trump' ? 1 : 0) || a.r - b.r,
  )[0]!;
export const high = (cs: TCard[]) => [...cs].sort((a, b) => pts(b) - pts(a) || b.r - a.r)[0]!;
