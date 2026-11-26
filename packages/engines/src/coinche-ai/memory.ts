// Coinche robots' memory: the cards fallen, the suits each player can no longer follow, and what is still hidden.
import {
  deck,
  isSuit,
  isTrump,
  points,
  power,
  team,
  winner,
  type CCard,
  type Coinche,
  type CPlay,
  type Trump,
} from '../coinche.js';
import type { Suit } from '../deck.js';

export interface Memory {
  c: Coinche;
  me: string;
  trump: Trump;
  hand: CCard[];
  gone: Set<string>; // cards played (or in my hand)
  voids: Record<string, Set<Suit>>; // suits a player can no longer follow
  us: (s: string) => boolean; // my team
}
const allPlays = (c: Coinche): CPlay[][] => {
  const byOrder: CPlay[][] = [];
  const counts: Record<string, number> = {};
  for (const w of c.winners) {
    const k = counts[w] ?? 0;
    byOrder.push(c.tricks[w]![k]!);
    counts[w] = k + 1;
  }
  return c.trick.length ? [...byOrder, c.trick] : byOrder;
};
export function remember(c: Coinche, me: string): Memory {
  const trump = c.contract!.suit,
    gone = new Set<string>(c.hands[me]!.map(x => x.id)),
    voids: Record<string, Set<Suit>> = Object.fromEntries(c.seats.map(s => [s, new Set<Suit>()]));
  for (const tr of allPlays(c)) {
    const lead = tr[0]!.card.s;
    tr.forEach((p, i) => {
      gone.add(p.card.id);
      if (i && p.card.s !== lead) {
        voids[p.by]!.add(lead);
        const before = tr.slice(0, i),
          partnerMaster = team(c, winner(before, trump)) === team(c, p.by);
        if (isSuit(trump) && p.card.s !== trump && (lead === trump || !partnerMaster)) voids[p.by]!.add(trump); // he had to trump: he has none
      }
    });
  }
  return { c, me, trump, hand: c.hands[me]!, gone, voids, us: s => team(c, s) === team(c, me) };
}
export const unseen = (m: Memory) => deck().filter(x => !m.gone.has(x.id));
/** No card still hidden beats this one in its suit (a master card). */
export const master = (m: Memory, cd: CCard) =>
  !unseen(m).some(x => x.s === cd.s && power(x, m.trump) > power(cd, m.trump));
export const pts = (m: Memory, cd: CCard) => points(cd, m.trump);
export const low = (m: Memory, cs: CCard[]) =>
  [...cs].sort(
    (a, b) =>
      pts(m, a) - pts(m, b) ||
      (isTrump(a, m.trump) ? 1 : 0) - (isTrump(b, m.trump) ? 1 : 0) ||
      power(a, m.trump) - power(b, m.trump),
  )[0]!;

/** Whether a player still to play may beat the trick (from what he may hold). */
export function mayBeat(m: Memory, x: string, trick: CPlay[]) {
  const lead = trick[0]!.card.s,
    w = trick.find(p => p.by === winner(trick, m.trump))!.card,
    hidden = unseen(m);
  const followHigher =
    !m.voids[x]!.has(lead) && hidden.some(h => h.s === lead && w.s === lead && power(h, m.trump) > power(w, m.trump));
  if (!isSuit(m.trump)) return followHigher; // SA, TA: nobody cuts
  const canTrump =
    (m.voids[x]!.has(lead) || lead === m.trump) &&
    !m.voids[x]!.has(m.trump) &&
    hidden.some(h => h.s === m.trump && (w.s !== m.trump || power(h, m.trump) > power(w, m.trump)));
  return (
    followHigher ||
    (lead !== m.trump ? (m.voids[x]!.has(lead) || hidden.filter(h => h.s === lead).length === 0) && canTrump : canTrump)
  );
}
export const after = (m: Memory) => {
  const i = m.c.seats.indexOf(m.me);
  return [1, 2, 3].map(k => m.c.seats[(i + k) % 4]!).slice(0, 3 - m.c.trick.length);
};
