// Coinche game: the new game and deal, the bidding (what a seat may say, bid, coinche, surcoinche) and the start of the play.
import { cut, shuffle, type DealMode } from '../deck.js';
import { deck, sortHand } from './cards.js';
import { winner } from './play.js';
import { next, team } from './seats.js';
import { CAPOT, TRUMPS, VALUES, isSuit, type CCard, type CPlay, type Coinche, type Say, type Trump } from './types.js';

/** A new game (scores at 0): the dealer is the last seat, the first one speaks. */
export const newGame = (seats: string[], target = 1000, now = Date.now()): Coinche =>
  dealt(
    {
      seats: [...seats],
      dealer: seats[3]!,
      scores: [0, 0],
      target,
      deal: 0,
      startedAt: now,
      history: [],
      over: false,
      winner: null,
    },
    false,
    null,
  );
/** The next deal: the dealer moves on (not before the first), 8 cards each, the bidding opens with the next seat (on
 *  his right: the Coinche is played to the right). */
export function dealHand(c: Coinche, rotate = true, mode: DealMode = 'random') {
  dealt(c, rotate, mode === 'classic' ? gathered(c) : null); // the last deal's cards gathered before the dealer moves
}
/** A new deal in the game `c` (a new one, or between two deals): from the pile (« classic ») or a shuffled pack. */
function dealt<C extends Pick<Coinche, 'seats' | 'dealer' | 'deal'> & Partial<Coinche>>(
  c: C,
  rotate: boolean,
  pile: CCard[] | null,
) {
  if (rotate) c.dealer = next(c, c.dealer);
  const hands: Record<string, CCard[]> = Object.fromEntries(c.seats.map(s => [s, [] as CCard[]]));
  if (pile) {
    // as at a table: the pack cut, then 3, 2 and 3 cards to each, from the seat after the dealer's
    const pack = cut(pile);
    for (const n of [3, 2, 3]) for (let k = 1; k <= 4; k++) hands[next(c, c.dealer, k)]!.push(...pack.splice(0, n));
    for (const s of c.seats) sortHand(hands[s]!);
  } else {
    const cards = shuffle(deck());
    for (let k = 0; k < 4; k++) {
      const s = next(c, c.dealer, k + 1);
      hands[s] = sortHand(cards.slice(k * 8, k * 8 + 8));
    }
  }
  return Object.assign(c, {
    hands,
    phase: 'bid' as const,
    speeches: [],
    contract: null,
    passes: 0,
    coincheBy: null,
    answer: [],
    turn: next(c, c.dealer),
    trick: [],
    lastTrick: [],
    lastWinner: null,
    tricks: Object.fromEntries(c.seats.map(s => [s, []])),
    winners: [],
    belote: { by: null, said: 0 },
    result: null,
    note: '',
    deal: c.deal + 1,
  });
}
/** The last deal's cards as they lie on the table at its end (« classic » deal): each team's tricks in the order they
 *  were taken, the bidders' first; after four passes, the hands thrown in as held. Null before the first deal. */
function gathered(c: Coinche): CCard[] | null {
  const tricks = tricksInOrder(c);
  if (tricks.length === 8) {
    const first = c.contract ? team(c, c.contract.by) : 0;
    const pile = [first, 1 - first].flatMap(t =>
      tricks.filter(tr => team(c, winner(tr, c.contract!.suit)) === t).flatMap(tr => tr.map(p => p.card)),
    );
    return pile.length === 32 ? pile : null;
  }
  const hands = c.seats.flatMap(s => c.hands?.[s] ?? []);
  return hands.length === 32 && hands.every(x => x.r > 0) ? hands : null;
}
/** The tricks in the order they were taken. */
export function tricksInOrder(c: Pick<Coinche, 'winners' | 'tricks'>): CPlay[][] {
  const seen: Record<string, number> = {};
  return (c.winners ?? []).map(w => {
    const k = seen[w] ?? 0;
    seen[w] = k + 1;
    return c.tricks[w]![k]!;
  });
}

/** What a seat may say now: pass, a bid higher than the contract (its values), coinche, surcoinche. */
export function options(c: Coinche, s: string) {
  if (c.phase !== 'bid' || c.turn !== s) return null;
  if (c.coincheBy) return { pass: true, values: [] as number[], coinche: false, surcoinche: c.answer.includes(s) };
  const k = c.contract;
  return {
    pass: true,
    values: VALUES.filter(v => !k || v > k.value),
    coinche: !!k && k.value !== CAPOT && team(c, k.by) !== team(c, s),
    surcoinche: false,
  };
}

/** A seat speaks; the bidding ends (play), or everyone passed (a new deal, said in `note`). */
export function bid(c: Coinche, s: string, say: Say) {
  const o = options(c, s);
  if (!o) return false;
  if (c.coincheBy) {
    // the bidders answer the coinche
    if (say.kind !== 'pass' && say.kind !== 'surcoinche') return false;
    c.speeches.push({ by: s, kind: say.kind });
    c.answer = c.answer.filter(x => x !== s);
    if (say.kind === 'surcoinche') {
      c.contract!.mult = 4;
      return startPlay(c);
    }
    if (!c.answer.length) return startPlay(c);
    c.turn = c.answer[0]!;
    return true;
  }
  if (say.kind === 'pass') {
    c.speeches.push({ by: s, kind: 'pass' });
    c.passes++;
    if (c.contract && c.passes >= 3) return startPlay(c);
    if (!c.contract && c.passes >= 4) {
      c.phase = 'done';
      c.turn = null;
      c.note = 'Tout le monde a passé : nouvelle donne.';
      return true;
    }
    c.turn = next(c, s);
    return true;
  }
  if (say.kind === 'bid') {
    if (!o.values.includes(say.value) || !TRUMPS.includes(say.suit)) return false;
    c.speeches.push({ by: s, kind: 'bid', value: say.value, suit: say.suit });
    c.contract = { by: s, value: say.value, suit: say.suit, mult: 1 };
    c.passes = 0;
    if (say.value === CAPOT) return startPlay(c); // the capot ends the bidding
    c.turn = next(c, s);
    return true;
  }
  if (say.kind === 'coinche') {
    if (!o.coinche) return false;
    c.speeches.push({ by: s, kind: 'coinche' });
    c.contract!.mult = 2;
    c.coincheBy = s;
    c.answer = [next(c, s), next(c, s, 3)]; // the bidders, in turn
    c.turn = c.answer[0]!;
    return true;
  }
  return false;
}

/** Who holds the King and the Queen of the trump suit (the belote); nobody at SA and TA, which have none. */
export function beloteHolder(seats: readonly string[], hands: Record<string, CCard[]>, trump: Trump): string | null {
  if (!isSuit(trump)) return null;
  return (
    seats.find(
      s => hands[s]!.some(x => x.s === trump && x.r === 13) && hands[s]!.some(x => x.s === trump && x.r === 12),
    ) ?? null
  );
}

function startPlay(c: Coinche) {
  const trump = c.contract!.suit;
  c.phase = 'play';
  c.turn = next(c, c.dealer);
  c.answer = [];
  for (const s of c.seats) c.hands[s] = sortHand(c.hands[s]!, trump);
  c.belote = { by: beloteHolder(c.seats, c.hands, trump), said: 0 };
  return true;
}
