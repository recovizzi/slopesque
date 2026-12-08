// Coinche play: the legal cards, the trick's winner and a card played, up to the deal's count.
import { power } from './cards.js';
import { count } from './score.js';
import { next, team } from './seats.js';
import { isSuit, type CCard, type CPlay, type Coinche, type Say, type Trump } from './types.js';

/** Who wins the trick so far: the highest trump, else the highest card of the suit led (at SA and TA: the highest of
 *  the suit led — no other suit can cut). */
export function winner(trick: CPlay[], trump: Trump) {
  const lead = trick[0]!.card.s;
  if (!isSuit(trump))
    return trick.filter(p => p.card.s === lead).reduce((w, p) => (power(p.card, trump) > power(w.card, trump) ? p : w))
      .by;
  return trick.reduce((w, p) => {
    const a = w.card,
      b = p.card;
    const beats = b.s === a.s ? power(b, trump) > power(a, trump) : b.s === trump && a.s !== trump;
    return beats && (b.s === lead || b.s === trump) ? p : w;
  }).by;
}

/** The cards a seat may play now (follow; on a trump lead go higher; trump unless the partner is master;
 *  overtrump, else undertrump). */
export function legal(c: Coinche, s: string): CCard[] {
  const hand = c.hands[s]!,
    trump = c.contract!.suit;
  if (!c.trick.length) return hand;
  if (!isSuit(trump)) {
    // SA: follow, else free; TA: follow and go higher than the best of the suit, else free
    const lead = c.trick[0]!.card.s,
      follow = hand.filter(x => x.s === lead);
    if (!follow.length) return hand;
    if (trump === 'SA') return follow;
    const top = Math.max(...c.trick.filter(p => p.card.s === lead).map(p => power(p.card, trump))),
      over = follow.filter(x => power(x, trump) > top);
    return over.length ? over : follow;
  }
  const lead = c.trick[0]!.card.s,
    trumps = hand.filter(x => x.s === trump);
  const top = Math.max(-1, ...c.trick.filter(p => p.card.s === trump).map(p => power(p.card, trump)));
  const over = trumps.filter(x => power(x, trump) > top);
  if (lead === trump) return trumps.length ? (over.length ? over : trumps) : hand;
  const follow = hand.filter(x => x.s === lead);
  if (follow.length) return follow;
  if (team(c, winner(c.trick, trump)) === team(c, s)) return hand; // the partner is master: free
  if (!trumps.length) return hand;
  return over.length ? over : trumps;
}

/** A card played; the belote said; the trick taken; the deal counted after the 8th. */
export function play(c: Coinche, s: string, cd: CCard) {
  if (c.phase !== 'play' || c.turn !== s || !legal(c, s).some(x => x.id === cd.id)) return false;
  const trump = c.contract!.suit;
  c.hands[s] = c.hands[s]!.filter(x => x.id !== cd.id);
  if (c.belote.by === s && cd.s === trump && (cd.r === 12 || cd.r === 13)) c.belote.said++;
  if (!c.trick.length) c.lastTrick = [];
  c.trick.push({ by: s, card: cd });
  if (c.trick.length < 4) {
    c.turn = next(c, s);
    return true;
  }
  const w = winner(c.trick, trump);
  c.tricks[w]!.push(c.trick);
  c.winners.push(w);
  c.lastWinner = w;
  c.lastTrick = c.trick;
  c.trick = [];
  if (c.winners.length === 8) {
    count(c);
    return true;
  }
  c.turn = w;
  return true;
}

/** The first move the rules allow at this seat (what a robot plays when the rules refuse its own): pass at the
 *  bidding (always allowed, answering a coinche too), else the first card it may play. */
export function firstLegal(c: Coinche, s: string): { say: Say } | { play: CCard } {
  return c.phase === 'bid' ? { say: { kind: 'pass' } } : { play: legal(c, s)[0]! };
}
