// Coinche robots, play by rules: the bidders draw the trumps, master cards, loading the partner's trick, cheap wins.
import { isSuit, isTrump, legal, partnerOf, power, winner, type CCard } from '../coinche.js';
import type { Rng } from './base.js';
import { after, low, master, mayBeat, pts, unseen, type Memory } from './memory.js';

export function playByRules(m: Memory, rng: Rng, mistake = 0): CCard {
  const cards = legal(m.c, m.me);
  if (cards.length === 1) return cards[0]!;
  if (mistake && rng() < mistake) return cards[Math.floor(rng() * cards.length)]!;
  const { c, trump } = m,
    trick = c.trick;
  if (!trick.length) return leadCard(m, cards);
  const w = winner(trick, trump),
    mine = m.us(w),
    rest = after(m);
  const sure = mine && rest.every(x => m.us(x) || !mayBeat(m, x, trick));
  const wins = cards.filter(cd => winner([...trick, { by: m.me, card: cd }], trump) === m.me);
  if (sure) {
    // load the partner's trick: the most points, keeping the strong trumps and the master cards of a long suit
    const load = cards.filter(cd => !isTrump(cd, trump) || (cd.r !== 11 && cd.r !== 9));
    const pool = load.length ? load : cards;
    return [...pool].sort((a, b) => pts(m, b) - pts(m, a) || (master(m, a) ? 1 : 0) - (master(m, b) ? 1 : 0))[0]!;
  }
  if (wins.length) {
    const last = rest.length === 0;
    const safe = wins.filter(
      cd => last || rest.every(x => m.us(x) || !mayBeat(m, x, [...trick, { by: m.me, card: cd }])),
    );
    const value = trick.reduce((n, p) => n + pts(m, p.card), 0);
    if (safe.length) return [...safe].sort((a, b) => power(a, trump) - power(b, trump))[0]!; // the cheapest that holds
    if (value >= 10 || trick.some(p => isSuit(trump) && p.card.s === trump))
      return [...wins].sort((a, b) => power(b, trump) - power(a, trump))[0]!;
  }
  return low(m, cards);
}

function leadCard(m: Memory, cards: CCard[]): CCard {
  const { c, trump } = m,
    attack = m.us(c.contract!.by),
    suit = isSuit(trump) ? trump : null,
    myTrumps = suit ? cards.filter(cd => cd.s === suit) : [];
  const theirs =
    !!suit && unseen(m).filter(x => x.s === suit).length > 0 && c.seats.some(x => !m.us(x) && !m.voids[x]!.has(suit));
  // the bidders draw the trumps with a master trump
  if (attack && theirs && myTrumps.length) {
    const top = myTrumps.find(cd => master(m, cd));
    if (top) return top;
    if (c.contract!.by === m.me && myTrumps.length >= 3)
      return myTrumps.sort((a, b) => power(b, trump) - power(a, trump))[0]!;
  }
  // a master card in a suit the opponents still follow
  const masters = cards.filter(
    cd =>
      cd.s !== suit &&
      master(m, cd) &&
      (!suit || c.seats.every(x => m.us(x) || !m.voids[x]!.has(cd.s) || m.voids[x]!.has(suit))),
  ); // SA, TA: nobody cuts
  if (masters.length) return masters.sort((a, b) => pts(m, b) - pts(m, a))[0]!;
  // a suit the partner cuts, when the opponents don't
  const partner = partnerOf(c, m.me),
    cut = suit ? cards.filter(cd => cd.s !== suit && m.voids[partner]!.has(cd.s) && !m.voids[partner]!.has(suit)) : [];
  if (cut.length) return low(m, cut);
  // else a small card, not a lonely 10, not a trump if I defend
  const plain = cards.filter(
    cd => cd.s !== suit && !(cd.r === 10 && !m.hand.some(x => x.s === cd.s && x.r === 14) && !m.gone.has(`${cd.s}14`)),
  );
  return low(
    m,
    plain.length ? plain : cards.filter(cd => cd.s !== suit).length ? cards.filter(cd => cd.s !== suit) : cards,
  );
}
