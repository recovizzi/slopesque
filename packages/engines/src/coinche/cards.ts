import {
  SUIT_NAME,
  SUIT_SIGN,
  SUITS,
  TRUMP_NAME,
  isSuit,
  isTrump,
  CAPOT,
  type CCard,
  type Contract,
  type Trump,
} from './types.js';
import type { Suit } from '../tdc.js';

const RANKS = [7, 8, 9, 10, 11, 12, 13, 14];
export function deck(): CCard[] {
  return SUITS.flatMap(s => RANKS.map(r => ({ id: `${s}${r}`, r, s })));
}
export const card = (id: string): CCard => ({ id, s: id[0] as Suit, r: Number(id.slice(1)) });
const TRUMP_ORDER = [7, 8, 12, 13, 10, 14, 9, 11]; // weakest → strongest
const PLAIN_ORDER = [7, 8, 9, 11, 12, 13, 10, 14];
/** A card's strength in its suit (trump or not). */
export const power = (c: CCard, trump: Trump) =>
  isTrump(c, trump) ? 100 + TRUMP_ORDER.indexOf(c.r) : PLAIN_ORDER.indexOf(c.r);
const TRUMP_PTS: Record<number, number> = { 11: 20, 9: 14, 14: 11, 10: 10, 13: 4, 12: 3 };
const PLAIN_PTS: Record<number, number> = { 14: 11, 10: 10, 13: 4, 12: 3, 11: 2 };
const SA_PTS: Record<number, number> = { 14: 19, 10: 10, 13: 4, 12: 3, 11: 2 }; // 38 a suit: 152, + 10 = 162
const TA_PTS: Record<number, number> = { 11: 14, 9: 9, 14: 6, 10: 5, 13: 3, 12: 1 };
export const points = (c: CCard, trump: Trump) =>
  trump === 'SA'
    ? (SA_PTS[c.r] ?? 0)
    : trump === 'TA'
      ? (TA_PTS[c.r] ?? 0)
      : c.s === trump
        ? (TRUMP_PTS[c.r] ?? 0)
        : (PLAIN_PTS[c.r] ?? 0);
export const rankLabel = (r: number) =>
  (({ 11: 'V', 12: 'D', 13: 'R', 14: 'A' }) as Record<number, string>)[r] ?? String(r);
export const rankName = (r: number) =>
  (({ 11: 'Valet', 12: 'Dame', 13: 'Roi', 14: 'As' }) as Record<number, string>)[r] ?? String(r);
export const cardName = (c: CCard) => `${rankName(c.r)} de ${SUIT_NAME[c.s]}`;
export const trumpLabel = (t: Trump) => (isSuit(t) ? SUIT_SIGN[t] : TRUMP_NAME[t]);
export const contractName = (k: Pick<Contract, 'value' | 'suit' | 'mult'>) =>
  `${k.value === CAPOT ? 'Capot' : k.value} ${trumpLabel(k.suit)}${k.mult === 4 ? ' surcoinché' : k.mult === 2 ? ' coinché' : ''}`;
/** The suits in a hand's order: the trump first once known, then the colours alternating (♥ ♠ ♦ ♣ for a heart trump). */
export function suitOrder(t: Trump | null, present: Suit[] = SUITS): Suit[] {
  const red = (s: Suit) => s === 'H' || s === 'D',
    trump = isSuit(t) ? t : null;
  if (!trump) {
    const all: Suit[] = ['S', 'H', 'C', 'D'];
    return [...all.filter(s => present.includes(s)), ...all.filter(s => !present.includes(s))];
  }
  const rest = [
      ...SUITS.filter(s => s !== trump && present.includes(s)),
      ...SUITS.filter(s => s !== trump && !present.includes(s)),
    ],
    out: Suit[] = [trump];
  while (rest.length) {
    const i = rest.findIndex(s => red(s) !== red(out.at(-1)!));
    out.push(rest.splice(i < 0 ? 0 : i, 1)[0]!);
  }
  return out;
}
/** The hand's order: by suit (the trump first, the colours alternating), each suit from its strongest card (at the
 *  trump: Valet, 9, As, 10, Roi, Dame, 8, 7). */
export function sortHand(cs: CCard[], trump: Trump | null = null) {
  const order = suitOrder(trump, [...new Set(cs.map(c => c.s))]); // the colours alternating among the suits held
  return cs.sort(
    (a, b) => order.indexOf(a.s) - order.indexOf(b.s) || power(b, trump ?? 'SA') - power(a, trump ?? 'SA'),
  );
}
