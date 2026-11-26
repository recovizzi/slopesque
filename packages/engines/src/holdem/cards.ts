// Hold'em cards: the deck, card and rank names, the hand evaluator and a hand's name.
import type { Suit } from '../tdc.js';
import type { HCard } from './types.js';

const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
export function deck(): HCard[] {
  return SUITS.flatMap(s => Array.from({ length: 13 }, (_, i) => ({ id: `${s}${i + 2}`, r: i + 2, s })));
}
export const card = (id: string): HCard => ({ id, s: id[0] as Suit, r: Number(id.slice(1)) });
export const rankLabel = (r: number) =>
  (({ 11: 'V', 12: 'D', 13: 'R', 14: 'A' }) as Record<number, string>)[r] ?? String(r);
const RANK = { 11: 'Valet', 12: 'Dame', 13: 'Roi', 14: 'As' } as Record<number, string>;
const RANKS = { 11: 'Valets', 12: 'Dames', 13: 'Rois', 14: 'As' } as Record<number, string>;
export const rankName = (r: number) => RANK[r] ?? String(r);
const of = (r: number, plural = true) => {
  const w = plural ? (RANKS[r] ?? String(r)) : rankName(r);
  return r === 14 ? `d'${w}` : `de ${w}`;
};
const au = (r: number) =>
  r === 14 ? "à l'As" : r === 11 ? 'au Valet' : r === 12 ? 'à la Dame' : r === 13 ? 'au Roi' : `au ${r}`;
export const SUIT_NAME: Record<Suit, string> = { S: 'pique', H: 'cœur', D: 'carreau', C: 'trèfle' };
export const cardName = (c: HCard) => `${rankName(c.r)} de ${SUIT_NAME[c.s]}`;

/** The hands, from the weakest (0) to the strongest (8; 9: the royal straight flush, a name only). */
export const HAND_NAMES = [
  'Carte haute',
  'Paire',
  'Double paire',
  'Brelan',
  'Quinte',
  'Couleur',
  'Full',
  'Carré',
  'Quinte flush',
  'Quinte flush royale',
];

export interface Eval {
  score: number;
  cat: number;
  five: HCard[];
  values: number[];
}
/** The highest straight in a set of ranks (a bit per rank, the As also as 1): its top card, or 0. */
function straightTop(bits: number) {
  if (bits & (1 << 14)) bits |= 1 << 1;
  for (let top = 14; top >= 5; top--) if (((bits >> (top - 4)) & 31) === 31) return top;
  return 0;
}
/** The best 5 cards of 5 to 7: its category, a score to compare (higher wins, equal ties) and the 5 cards. */
export function evaluate(cards: HCard[]): Eval {
  const bySuit: Record<string, HCard[]> = { S: [], H: [], D: [], C: [] },
    byRank: HCard[][] = Array.from({ length: 15 }, () => []);
  let bits = 0;
  for (const c of cards) {
    bySuit[c.s]!.push(c);
    byRank[c.r]!.push(c);
    bits |= 1 << c.r;
  }
  const score = (cat: number, values: number[]) => [0, 1, 2, 3, 4].reduce((s, i) => s * 15 + (values[i] ?? 0), cat);
  const run = (top: number, pool: HCard[]) =>
    Array.from({ length: 5 }, (_, k) => {
      const r = top - k === 1 ? 14 : top - k;
      return pool.find(c => c.r === r)!;
    });
  const flush = Object.values(bySuit).find(cs => cs.length >= 5);
  if (flush) {
    let fb = 0;
    for (const c of flush) fb |= 1 << c.r;
    const top = straightTop(fb);
    if (top) return { cat: 8, score: score(8, [top]), five: run(top, flush), values: [top] };
  }
  const groups = byRank
    .map((cs, r) => ({ r, cs }))
    .filter(g => g.cs.length)
    .sort((a, b) => b.cs.length - a.cs.length || b.r - a.r);
  const kick = (n: number, not: number[]) =>
    byRank
      .flatMap((cs, r) => (not.includes(r) ? [] : cs))
      .sort((a, b) => b.r - a.r)
      .slice(0, n);
  const g0 = groups[0]!,
    g1 = groups[1];
  if (g0.cs.length === 4) {
    const k = kick(1, [g0.r]);
    return { cat: 7, score: score(7, [g0.r, k[0]!.r]), five: [...g0.cs, ...k], values: [g0.r, k[0]!.r] };
  }
  if (g0.cs.length === 3 && g1 && g1.cs.length >= 2)
    return { cat: 6, score: score(6, [g0.r, g1.r]), five: [...g0.cs, ...g1.cs.slice(0, 2)], values: [g0.r, g1.r] };
  if (flush) {
    const f = [...flush].sort((a, b) => b.r - a.r).slice(0, 5);
    return {
      cat: 5,
      score: score(
        5,
        f.map(c => c.r),
      ),
      five: f,
      values: f.map(c => c.r),
    };
  }
  const top = straightTop(bits);
  if (top) return { cat: 4, score: score(4, [top]), five: run(top, cards), values: [top] };
  if (g0.cs.length === 3) {
    const k = kick(2, [g0.r]);
    return {
      cat: 3,
      score: score(3, [g0.r, ...k.map(c => c.r)]),
      five: [...g0.cs, ...k],
      values: [g0.r, ...k.map(c => c.r)],
    };
  }
  if (g0.cs.length === 2 && g1 && g1.cs.length === 2) {
    const k = kick(1, [g0.r, g1.r]);
    return {
      cat: 2,
      score: score(2, [g0.r, g1.r, k[0]?.r ?? 0]),
      five: [...g0.cs, ...g1.cs, ...k],
      values: [g0.r, g1.r, k[0]?.r ?? 0],
    };
  }
  if (g0.cs.length === 2) {
    const k = kick(3, [g0.r]);
    return {
      cat: 1,
      score: score(1, [g0.r, ...k.map(c => c.r)]),
      five: [...g0.cs, ...k],
      values: [g0.r, ...k.map(c => c.r)],
    };
  }
  const k = kick(5, []);
  return {
    cat: 0,
    score: score(
      0,
      k.map(c => c.r),
    ),
    five: k,
    values: k.map(c => c.r),
  };
}

/** A hand in words: « Paire de Rois », « Full aux Dames par les 4 », « Quinte au Valet »… */
export function handName(e: Pick<Eval, 'cat' | 'values'>) {
  const [a = 0, b = 0] = e.values;
  switch (e.cat) {
    case 8:
      return a === 14 ? 'Quinte flush royale' : `Quinte flush ${au(a)}`;
    case 7:
      return `Carré ${of(a)}`;
    case 6:
      return `Full aux ${RANKS[a] ?? a} par les ${RANKS[b] ?? b}`;
    case 5:
      return `Couleur ${au(a)}`;
    case 4:
      return `Quinte ${au(a)}`;
    case 3:
      return `Brelan ${of(a)}`;
    case 2:
      return `Double paire, ${RANKS[a] ?? a} et ${RANKS[b] ?? b}`;
    case 1:
      return `Paire ${of(a)}`;
    default:
      return `Hauteur ${rankName(a)}`;
  }
}
