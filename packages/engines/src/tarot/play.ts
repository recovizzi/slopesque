// Tarot discard and play: the écart, legal cards, trick winner, playing a card; the first move the rules allow.
import { isBout, type Move, type TCard, type TPlay, type Tarot } from './cards.js';
import { bidsFor, callable, nextSeat } from './deal.js';
import { count, sideOf } from './score.js';

/** The écart: as many cards as the chien had (6 at 4, 3 at 5). */
export const ecartSize = (t: Tarot) => (t.seats.length === 5 ? 3 : 6);

/** What may go in the écart: no King, no bout; a trump only if nothing else is left. */
export function canDiscard(t: Tarot, c: TCard) {
  if (c.kind === 'excuse' || isBout(c) || (c.kind === 'suit' && c.r === 14)) return false;
  if (c.kind === 'trump') return t.hands[t.taker!]!.filter(x => x.kind === 'suit' && x.r !== 14).length < ecartSize(t);
  return true;
}

export function discard(t: Tarot, cards: TCard[]) {
  if (t.phase !== 'dog' || cards.length !== ecartSize(t) || !cards.every(c => canDiscard(t, c))) return false;
  t.hands[t.taker!] = t.hands[t.taker!]!.filter(c => !cards.some(x => x.id === c.id));
  t.ecart = cards;
  t.phase = 'play';
  t.turn = t.seats[0]!;
  return true;
}

/** The cards a player may play now (following, trumping, overtrumping; the Excuse always). */
export function legal(t: Tarot, id: string): TCard[] {
  const hand = t.hands[id]!;
  const lead = t.trick.find(p => p.card.kind !== 'excuse')?.card; // the Excuse led: the next card sets the suit
  const first = Object.values(t.won).every(w => !w.length);
  if (!t.trick.length && first && t.called) {
    // at 5, the first lead: not in the called suit, except the called card
    const ok = hand!.filter(c => c.kind !== 'suit' || c.s !== t.called!.s || c.id === t.called!.id);
    return ok.length ? ok : hand;
  }
  if (!lead) return hand;
  const trumps = hand!.filter(c => c.kind === 'trump'),
    ex = hand!.filter(c => c.kind === 'excuse');
  const topTrump = Math.max(0, ...t.trick.filter(p => p.card.kind === 'trump').map(p => p.card.r));
  const over = trumps.filter(c => c.r > topTrump);
  if (lead.kind === 'trump') return trumps.length ? [...(over.length ? over : trumps), ...ex] : hand;
  const follow = hand!.filter(c => c.kind === 'suit' && c.s === lead.s);
  if (follow.length) return [...follow, ...ex];
  if (trumps.length) return [...(over.length ? over : trumps), ...ex];
  return hand;
}

/** Who takes the trick: the highest trump, else the highest card of the suit led (never the Excuse). */
export function winner(trick: TPlay[]) {
  const lead = trick.find(p => p.card.kind !== 'excuse')?.card;
  if (!lead) return trick[0]!.by; // only the Excuse so far (led): nobody beats it yet
  const trumps = trick.filter(p => p.card.kind === 'trump');
  if (trumps.length) return trumps.reduce((a, b) => (b.card.r > a.card.r ? b : a)).by;
  return trick
    .filter(p => p.card.kind === 'suit' && p.card.s === lead?.s)
    .reduce((a, b) => (b.card.r > a.card.r ? b : a)).by;
}

export function play(t: Tarot, id: string, card: TCard) {
  if (t.phase !== 'play' || t.turn !== id || !legal(t, id).some(c => c.id === card.id)) return false;
  t.hands[id] = t.hands[id]!.filter(c => c.id !== card.id);
  if (t.called?.id === card.id) t.revealed = true; // the partner is known
  if (!t.started.includes(id)) t.started.push(id);
  if (!t.trick.length) t.lastTrick = [];
  t.trick.push({ by: id, card });
  if (t.trick.length < t.seats.length) {
    t.turn = nextSeat(t, id);
    return true;
  }
  const last = Object.values(t.hands).every(h => !h.length),
    side = sideOf(t);
  // a chelem: the Excuse led to the last trick by a side that took all the others wins it
  const excuseSlam =
    last &&
    t.trick[0]!.card.kind === 'excuse' &&
    t.winners.length > 0 &&
    t.winners.every(x => side(x) === side(t.trick[0]!.by));
  const w = excuseSlam ? t.trick[0]!.by : winner(t.trick);
  // the Excuse stays with its owner's camp (the half point given in exchange: the count); played to the last trick,
  // outside a chelem, it changes camp (FFT), whoever takes the trick
  const other = (x: string) => (!side(x) ? t.taker! : side(w) ? t.seats.find(s => !side(s))! : w);
  for (const p of t.trick) {
    const to = p.card.kind !== 'excuse' ? w : !last ? p.by : excuseSlam ? w : other(p.by);
    t.won[to]!.push(p.card);
  }
  t.tricks[w]!.push(t.trick);
  t.winners.push(w);
  t.lastWinner = w;
  t.lastTrick = t.trick;
  t.trick = [];
  if (last) {
    count(t);
    return true;
  }
  t.turn = w;
  return true;
}

/** The first move the rules allow at this seat (what a robot plays when the rules refuse its own): pass at the
 *  bidding, the first card the taker may call, the first cards he may put in the écart, the first card it may play. */
export function firstLegal(t: Tarot, seat: string): Move {
  if (t.phase === 'bid') return { bid: bidsFor(t)[0]! };
  if (t.phase === 'call') return { call: callable(t)[0]!.id };
  if (t.phase === 'dog') return { discard: t.hands[t.taker!]!.filter(c => canDiscard(t, c)).slice(0, ecartSize(t)) };
  return { play: legal(t, seat)[0]! };
}
