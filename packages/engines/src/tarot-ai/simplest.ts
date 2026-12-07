// Tarot robots, the simplest: a bid, a call, an écart and a card from the strength of the hand. The server plays them
// when the rules refuse the move of the real robot (tarot-ai.ts).
import type { Suit } from '../deck.js';
import {
  bidsFor,
  callable,
  canDiscard,
  ecartSize,
  halfPoints,
  isBout,
  legal,
  winner,
  type Bid,
  type TCard,
  type Tarot,
} from '../tarot.js';

/** A bot's bid from the strength of its hand (trumps, bouts, Kings, long suits). */
export function botBid(t: Tarot, id: string): Bid {
  const h = t.hands[id],
    trumps = h!.filter(c => c.kind === 'trump'),
    bouts = h!.filter(isBout).length;
  const kings = h!.filter(c => c.kind === 'suit' && c.r === 14).length,
    high = trumps.filter(c => c.r >= 16).length;
  const s = trumps.length * 2 + high * 2 + bouts * 6 + kings * 3;
  const want: Bid = s >= 46 ? 'contre' : s >= 40 ? 'sans' : s >= 30 ? 'garde' : s >= 24 ? 'prise' : 'pass';
  return bidsFor(t).includes(want) ? want : 'pass';
}

/** The bot's call: the King (Queen…) of the suit it holds most of, not its own if it can. */
export function botCall(t: Tarot): string {
  const h = t.hands[t.taker!],
    len = (s?: Suit) => h!.filter(c => c.s === s).length;
  const options = callable(t).sort(
    (a, b) => Number(h!.some(c => c.id === a.id)) - Number(h!.some(c => c.id === b.id)) || len(b.s) - len(a.s),
  );
  return options[0]!.id;
}

/** The bot's écart: the lowest cards of its shortest suits (no King, no bout). */
export function botDiscard(t: Tarot): TCard[] {
  const h = t.hands[t.taker!],
    len = (s?: Suit) => h!.filter(c => c.s === s).length;
  return h!
    .filter(c => canDiscard(t, c))
    .sort(
      (a, b) =>
        (a.kind === 'trump' ? 1 : 0) - (b.kind === 'trump' ? 1 : 0) ||
        len(a.s) - len(b.s) ||
        halfPoints(a) - halfPoints(b) ||
        a.r - b.r,
    )
    .slice(0, ecartSize(t));
}

/** The bot's card: it wins cheaply when it can, else gives its lowest; its own side winning, it gives points. */
export function botPlay(t: Tarot, id: string): TCard {
  const ok = legal(t, id).filter(c => c.kind !== 'excuse' || t.hands[id]!.length <= 2 || legal(t, id).length === 1);
  const cards = ok.length ? ok : legal(t, id),
    low = (cs: TCard[]) => [...cs].sort((a, b) => halfPoints(a) - halfPoints(b) || a.r - b.r)[0]!;
  if (!t.trick.length) {
    if (id === t.taker) {
      const tr = cards.filter(c => c.kind === 'trump' && c.r > 15 && c.r !== 21);
      if (tr.length) return tr[tr.length - 1]!;
    }
    return low(cards.filter(c => c.kind === 'suit').length ? cards.filter(c => c.kind === 'suit') : cards);
  }
  const side = (x: string) => x === t.taker || x === t.partner; // on the seat's view: the partner once revealed, or to himself
  const w = winner(t.trick),
    same = (a: string) => side(a) === side(id);
  if (same(w) && t.trick.length === t.seats.length - 1)
    return (
      [...cards]
        .sort((a, b) => halfPoints(b) - halfPoints(a) || b.r - a.r)
        .find(c => c.kind !== 'trump' || c.r !== 1) ?? low(cards)
    );
  const beats = cards.filter(
    c => winner([...t.trick, { by: id, card: c }]) === id && !(c.kind === 'trump' && c.r === 1),
  );
  return beats.length ? low(beats) : low(cards);
}

/** The simplest robot's move for a seat, on its view (at the écart and the call, the seat is the taker's). */
export function simplest(
  t: Tarot,
  seat: string,
): { bid: Bid } | { call: string } | { discard: TCard[] } | { play: TCard } {
  if (t.phase === 'bid') return { bid: botBid(t, seat) };
  if (t.phase === 'call') return { call: botCall(t) };
  if (t.phase === 'dog') return { discard: botDiscard(t) };
  return { play: botPlay(t, seat) };
}
