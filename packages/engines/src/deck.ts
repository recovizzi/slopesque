// What every card game shares: the suits, a shuffle and a cut, the rank names and the parser of a card's id.
import { randomInt } from './random.js';

export type Suit = 'S' | 'H' | 'D' | 'C';

/** A suit card of the games that play 32 or 52 cards (the Trou du cul, the Hold'em, the Coinche): `r` its rank (11 Valet,
 *  12 Dame, 13 Roi, 14 As; the Trou du cul's 2 is 15). */
export interface Card {
  id: string;
  r: number;
  s: Suit;
}

/** A hand a seat may not see: `n` backs (no rank, no suit), with `extra` fields where a game's card has more; the key
 *  order is fixed (id, extra, r, s). */
export const backs = <E extends object = object>(n: number, extra: E = {} as E): (Card & E)[] =>
  Array.from({ length: n }, (_, i) => ({ id: `x${i}`, ...extra, r: 0, s: 'S' as Suit }));

/** How the cards are dealt: « random » (the pack fully shuffled each deal) or « classic » (as at a table: the tricks
 *  gathered in order, cut, dealt by packets — the colours stay grouped, more unbalanced hands). */
export type DealMode = 'random' | 'classic';

export const SUIT_NAME: Record<Suit, string> = { S: 'pique', H: 'cœur', D: 'carreau', C: 'trèfle' };

/** A pack shuffled in place (and returned), with the platform's random source. */
export function shuffle<T>(a: T[]) {
  const r = crypto.getRandomValues(new Uint32Array(a.length));
  for (let i = a.length - 1; i > 0; i--) {
    const j = r[i]! % (i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** The pack cut, as at a table: a random part (3 cards at least on each side) put under the rest. */
export function cut<T>(pile: T[]) {
  const k = 3 + randomInt(Math.max(1, pile.length - 5));
  return [...pile.slice(k), ...pile.slice(0, k)];
}

/** A rank's letter (V, D, R, A); `extra` names more ranks (the Trou du cul's 2 is the rank 15). */
export const rankLabel = (r: number, extra: Record<number, string> = {}) =>
  ({ 11: 'V', 12: 'D', 13: 'R', 14: 'A', ...extra })[r] ?? String(r);
/** A rank's name (Valet, Dame, Roi, As); `extra` names more ranks. */
export const rankName = (r: number, extra: Record<number, string> = {}) =>
  ({ 11: 'Valet', 12: 'Dame', 13: 'Roi', 14: 'As', ...extra })[r] ?? String(r);

/** A card from its id: the suit's letter then the rank (« S14 »), as the Coinche and the Hold'em write it. */
export const cardFromId = (id: string): Card => ({ id, s: id[0] as Suit, r: Number(id.slice(1)) });
