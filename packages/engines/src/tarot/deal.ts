// Tarot deal and bidding: dealing (random or « classic »), bids, the call at 5, poignées and chelem announcements.
import { cut, shuffle as mix, type DealMode } from '../tdc.js';
import { ORDER, SUITS, deck, handfulSizes, sortHand, type Bid, type Kind, type TCard, type Tarot } from './cards.js';

const shuffle = mix;

/** A new deal for these 4 or 5 seats; with the same players as before, the seats turn (the first player bids and
 *  leads; next deal, the next one). */
export function deal(seats: string[], prev: Tarot | null, mode: DealMode = 'random'): Tarot {
  const same = prev && prev.seats.length === seats.length && prev.seats.every(id => seats.includes(id));
  const order = same ? [...prev!.seats.slice(1), prev!.seats[0]] : seats;
  const n = order.length === 5 ? 15 : 18,
    hands: Record<string, TCard[]> = Object.fromEntries(order.map(id => [id, [] as TCard[]]));
  const pile = mode === 'classic' && prev ? gathered(prev) : null;
  let chien: TCard[] = [];
  if (pile) {
    // as at a table: the pack cut, 3 by 3 from the first player; a card to the chien after the first packet of each round
    const pack = cut(pile),
      size = 78 - order.length * n;
    for (let round = 0; round < n / 3; round++)
      order.forEach((id, k) => {
        hands[id]!.push(...pack.splice(0, 3));
        if (k === 0 && chien.length < size) chien.push(pack.shift()!);
      });
    for (const id of order) sortHand(hands[id]!);
  } else {
    const cards = shuffle(deck());
    order.forEach((id, k) => {
      hands[id] = sortHand(cards.slice(k * n, k * n + n));
    });
    chien = cards.slice(order.length * n);
  }
  return {
    seats: order,
    hands,
    chien,
    phase: 'bid',
    bids: {},
    turn: order[0],
    taker: null,
    bid: null,
    called: null,
    partner: null,
    revealed: false,
    ecart: [],
    trick: [],
    lastTrick: [],
    won: Object.fromEntries(order.map(id => [id, []])),
    tricks: Object.fromEntries(order.map(id => [id, []])),
    lastWinner: null,
    deal: (prev?.deal ?? 0) + 1,
    startedAt: prev?.startedAt ?? Date.now(),
    result: null,
    note: '',
    shownChien: [],
    chelem: null,
    handfuls: {},
    started: [],
    winners: [],
  };
}

/** The last deal's cards as they lie at its end (« classic » deal): the tricks in the order they were taken (the taker's
 *  side first), then the écart; if all passed, the hands as held and the chien. Null if it can't be told. */
function gathered(t: Tarot): TCard[] | null {
  let pile: TCard[];
  if (t.winners.length) {
    const seen: Record<string, number> = {},
      tricks = t.winners.map(w => {
        const k = seen[w] ?? 0;
        seen[w] = k + 1;
        return { w, tr: t.tricks[w]![k]! };
      });
    const side = (x: string) => x === t.taker || (!!t.partner && x === t.partner);
    pile = [...tricks.filter(x => side(x.w)), ...tricks.filter(x => !side(x.w))]
      .flatMap(x => x.tr.map(p => p.card))
      .concat(t.ecart.length ? t.ecart : t.chien);
  } else pile = [...t.seats.flatMap(s => t.hands[s] ?? []), ...t.chien];
  return pile.length === 78 && new Set(pile.map(c => c.id)).size === 78 ? pile : null;
}

const best = (t: Tarot) =>
  Object.values(t.bids).reduce((m, b) => (ORDER.indexOf(b) > ORDER.indexOf(m) ? b : m), 'pass' as Bid);
/** The bids still possible for a player: pass, or higher than the best so far. */
export const bidsFor = (t: Tarot) =>
  ORDER.filter(b => b === 'pass' || ORDER.indexOf(b) > ORDER.indexOf(best(t))) as Bid[];
export const nextSeat = (t: Tarot, id: string) => t.seats[(t.seats.indexOf(id) + 1) % t.seats.length];

/** A bid; after the 4: a taker (the chien shown for Prise and Garde) or, if all passed, a new deal. */
export function bid(t: Tarot, id: string, b: Bid) {
  if (t.phase !== 'bid' || t.turn !== id || !bidsFor(t).includes(b)) return false;
  t.bids[id] = b;
  if (Object.keys(t.bids).length < t.seats.length) {
    t.turn = nextSeat(t, id);
    return true;
  }
  const top = best(t);
  if (top === 'pass') {
    t.phase = 'done';
    t.turn = null;
    t.note = 'Tout le monde a passé : nouvelle donne.';
    return true;
  }
  t.taker = t.seats.find(s => t.bids[s] === top)!;
  t.bid = top as Exclude<Bid, 'pass'>;
  if (t.seats.length === 5) {
    t.phase = 'call';
    t.turn = t.taker;
    return true;
  } // at 5: a King called first
  afterCall(t);
  return true;
}

function afterCall(t: Tarot) {
  if (t.bid === 'sans' || t.bid === 'contre') {
    t.ecart = t.chien;
    t.phase = 'play';
    t.turn = t.seats[0];
  } else {
    t.shownChien = [...t.chien];
    t.hands[t.taker!] = sortHand([...t.hands[t.taker!], ...t.chien]);
    t.phase = 'dog';
    t.turn = t.taker;
  }
}

/** The poignées a player may show now (before his first card): the levels his trumps reach (the Excuse counts for one
 *  if it would be his last). */
export function handfulLevels(t: Tarot, id: string): (1 | 2 | 3)[] {
  if (t.phase !== 'play' || t.started.includes(id) || t.handfuls[id]) return [];
  const h = t.hands[id],
    n = h.filter(c => c.kind === 'trump').length + (h.some(c => c.kind === 'excuse') ? 1 : 0);
  return handfulSizes(t.seats.length).flatMap((size, i) => (n >= size ? [(i + 1) as 1 | 2 | 3] : []));
}

/** A poignée shown: exactly its number of trumps (the lowest ones; the Excuse only if no other trump is left hidden). */
export function declareHandful(t: Tarot, id: string, level: 1 | 2 | 3) {
  if (!handfulLevels(t, id).includes(level)) return false;
  const size = handfulSizes(t.seats.length)[level - 1]!,
    trumps = t.hands[id].filter(c => c.kind === 'trump').sort((a, b) => a.r - b.r);
  const cards =
    trumps.length >= size ? trumps.slice(0, size) : [...trumps, t.hands[id].find(c => c.kind === 'excuse')!];
  t.handfuls[id] = { level, cards };
  return true;
}

/** The taker announces a chelem (before the first card): he leads. */
export function announceChelem(t: Tarot, id: string) {
  if (t.phase !== 'play' || id !== t.taker || t.chelem || t.started.length || t.trick.length) return false;
  t.chelem = id;
  t.turn = id;
  return true;
}

/** At 5, the cards the taker may call: the 4 Kings; a Queen if he has the 4 Kings; a Cavalier if the 4 Queens too. */
export function callable(t: Tarot): TCard[] {
  const h = t.hands[t.taker!];
  for (const r of [14, 13, 12]) {
    if (h.filter(c => c.kind === 'suit' && c.r === r).length < 4)
      return SUITS.map(s => ({ id: `${s}${r}`, kind: 'suit' as Kind, r, s }));
  }
  return SUITS.map(s => ({ id: `${s}11`, kind: 'suit' as Kind, r: 11, s }));
}

/** The taker calls a card: its holder is his partner (himself, or nobody if it is in the chien: he plays alone). */
export function call(t: Tarot, id: string, cardId: string) {
  const c = callable(t).find(x => x.id === cardId);
  if (t.phase !== 'call' || t.turn !== id || !c) return false;
  t.called = c;
  t.partner = t.seats.find(s => t.hands[s].some(x => x.id === c.id)) ?? null;
  afterCall(t);
  return true;
}
