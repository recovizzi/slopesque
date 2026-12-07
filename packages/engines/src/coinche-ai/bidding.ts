// Coinche robots' bidding: a hand's strength for each trump, the bid it is worth, coinche and surcoinche, and « fort »
// bidding by simulation.
import {
  CAPOT,
  deck,
  isSuit,
  isTrump,
  options,
  partnerOf,
  play,
  SUITS,
  team,
  TRUMPS,
  type CCard,
  type Coinche,
  type Contract,
  type Say,
  type Trump,
} from '../coinche.js';
import type { Suit } from '../deck.js';
import type { Level, Rng } from './base.js';
import { remember } from './memory.js';
import { playByRules } from './rules.js';

/** A hand's strength with this trump: about the points it brings (its team's, with an average partner). Sans atout:
 *  the Aces, the 10s behind them, a long suit led by its Ace; tout atout: the Jacks, the 9s behind them, the Aces. */
function strength(hand: CCard[], trump: Trump) {
  const has0 = (r: number, s: Suit) => hand.some(cd => cd.s === s && cd.r === r);
  if (trump === 'SA')
    return SUITS.reduce((v, s) => {
      const n = hand.filter(cd => cd.s === s).length,
        a = has0(14, s);
      return (
        v +
        (a ? 24 : 0) +
        (has0(10, s) ? (a ? 14 : n >= 2 ? 4 : 0) : 0) +
        (a && has0(13, s) && has0(10, s) ? 6 : 0) +
        (a && n >= 4 ? (n - 3) * 8 : 0)
      );
    }, 0);
  if (trump === 'TA')
    return SUITS.reduce((v, s) => {
      const n = hand.filter(cd => cd.s === s).length,
        j = has0(11, s);
      return (
        v +
        (j ? 22 : 0) +
        (has0(9, s) ? (j ? 14 : n >= 2 ? 5 : 0) : 0) +
        (has0(14, s) && j && has0(9, s) ? 6 : 0) +
        (j && n >= 4 ? (n - 3) * 6 : 0)
      );
    }, 0);
  const tr = hand.filter(cd => cd.s === trump),
    has = (r: number, s = trump) => hand.some(cd => cd.s === s && cd.r === r);
  let v = 0;
  if (has(11)) v += 25;
  if (has(9)) v += has(11) || tr.length >= 3 ? 17 : 8;
  if (has(14)) v += 10;
  if (has(10)) v += 6;
  v += Math.max(0, tr.length - 2) * 8;
  if (has(13) && has(12)) v += 20;
  for (const s of SUITS.filter(x => x !== trump)) {
    const n = hand.filter(cd => cd.s === s).length;
    if (has(14, s)) v += 12;
    if (has(10, s)) v += has(14, s) ? 8 : n >= 2 ? 3 : 0;
    if (n === 0 && tr.length >= 2) v += 6; // a void: a trick to cut
  }
  return v;
}
/** The points my team makes about 85 times out of 100 with this strength (measured: 3 000 deals played by « moyen »):
 *  a fall costs 160 + the bid, a cautious bid wins more (`pnpm coinche:duel`). */
const sure = (v: number, t: Trump) => (t === 'SA' ? 34 + 0.63 * v : t === 'TA' ? 26 + 0.67 * v : 8 + 1.2 * v); // measured for each kind (4 000 deals each)
/** The bid these points are worth (82 at least), or 0. */
const worth = (p: number) => (p >= 82 ? Math.min(160, Math.floor(p / 10) * 10) : 0);

/** The contract my hand makes best: the most points sure (strengths of SA and TA are on their own scales). */
function bestTrump(hand: CCard[]) {
  return TRUMPS.map(s => ({ s, v: strength(hand, s) })).sort((a, b) => sure(b.v, b.s) - sure(a.v, a.s))[0]!;
}

/** « fort »: the deal played on hands drawn at random, me bidding this trump: the points my team makes 9 times out of
 *  10, for each suit. */
function simulateBid(c: Coinche, me: string, rng: Rng, deals = 14, pct = 0.1) {
  const hand = c.hands[me]!,
    mine = new Set(hand.map(x => x.id)),
    rest = deck().filter(x => !mine.has(x.id));
  return TRUMPS.map(s => {
    const made: number[] = [];
    for (let k = 0; k < deals; k++) {
      const cards = [...rest].sort(() => rng() - 0.5),
        w: Coinche = structuredClone({ ...c, hands: {}, result: null, history: [] }) as Coinche;
      let i = 0;
      for (const x of c.seats) w.hands[x] = x === me ? [...hand] : cards.slice(i * 8, (i += 1) * 8);
      Object.assign(w, {
        phase: 'play',
        contract: { by: me, value: 80, suit: s, mult: 1 },
        turn: c.seats[(c.seats.indexOf(c.dealer) + 1) % 4],
        trick: [],
        winners: [],
        tricks: Object.fromEntries(c.seats.map(x => [x, []])),
      });
      w.belote = {
        by: isSuit(s)
          ? (c.seats.find(
              x => w.hands[x]!.some(y => y.s === s && y.r === 13) && w.hands[x]!.some(y => y.s === s && y.r === 12),
            ) ?? null)
          : null,
        said: 0,
      };
      for (let n = 0; n < 40 && w.phase === 'play'; n++) {
        const x = w.turn!;
        play(w, x, playByRules(remember(w, x), rng));
      }
      const r = w.result!,
        t = team(c, me);
      made.push(r.points[t] + (r.belote === t ? 20 : 0));
    }
    made.sort((a, b) => a - b);
    return { s, p: made[Math.floor(made.length * pct)]! };
  }).sort((a, b) => b.p - a.p)[0]!;
}

const NOISE: Record<Level, number> = { facile: 30, moyen: 6, fort: 0 };

type Options = NonNullable<ReturnType<typeof options>>;

/** The bidding is coinched: surcoinche a sure contract (not for a beginner), else pass. */
function afterCoinche(c: Coinche, me: string, level: Level, o: Options): Say {
  const k = c.contract!,
    v = strength(c.hands[me]!, k.suit) + (k.by === me ? 0 : 20);
  return o.surcoinche && worth(sure(v, k.suit)) >= k.value + 30 && level !== 'facile'
    ? { kind: 'surcoinche' }
    : { kind: 'pass' };
}

/** The opponents' contract: coinche when the defence (my Aces, my trumps in their suit) holds it. */
function holdsContract(hand: CCard[], k: Contract, level: Level, rng: Rng) {
  const tr = hand.filter(x => isTrump(x, k.suit)),
    aces = hand.filter(x => !isTrump(x, k.suit) && x.r === 14).length;
  const def =
    (isSuit(k.suit)
      ? aces * 16 +
        (tr.some(x => x.r === 11) ? 22 : 0) +
        (tr.some(x => x.r === 9) ? 10 : 0) +
        Math.max(0, tr.length - 1) * 6
      : k.suit === 'SA'
        ? aces * 24 + hand.filter(x => x.r === 10 && hand.some(y => y.s === x.s && y.r === 14)).length * 10
        : hand.filter(x => x.r === 11).length * 24 +
          hand.filter(x => x.r === 9 && hand.some(y => y.s === x.s && y.r === 11)).length * 10) +
    (level === 'facile' ? (rng() - 0.5) * 40 : 0);
  return def >= 162 - k.value + 25 && k.value >= 90;
}

/** My side holds the contract and my partner has bid: support it with my Aces and top trumps in his suit (a raise),
 *  else pass. */
function supportPartner(hand: CCard[], partnerBid: { value: number; suit: Trump }, k: Contract, o: Options): Say {
  const ps = partnerBid.suit,
    tr = isSuit(ps) ? hand.filter(x => x.s === ps) : [];
  const support =
    ps === 'SA'
      ? hand.filter(x => x.r === 14).length * 10
      : ps === 'TA'
        ? hand.filter(x => x.r === 11).length * 10 + hand.filter(x => x.r === 9).length * 5
        : hand.filter(x => x.s !== ps && x.r === 14).length * 10 +
          (tr.some(x => x.r === 11) ? 20 : tr.some(x => x.r === 9) ? 10 : 0) +
          (tr.length >= 3 ? 10 : 0);
  const raise = Math.min(160, partnerBid.value + Math.floor(support / 10) * 10 - 10);
  return raise > k.value && o.values.includes(raise)
    ? { kind: 'bid', value: raise, suit: partnerBid.suit }
    : { kind: 'pass' };
}

/** A robot's word in the bidding on its seat's view. */
export function aiSay(c: Coinche, me: string, level: Level, rng: Rng): Say {
  const o = options(c, me)!,
    hand = c.hands[me]!,
    k = c.contract;
  if (c.coincheBy) return afterCoinche(c, me, level, o);
  const partner = partnerOf(c, me),
    mineK = k && team(c, k.by) === team(c, me);
  if (k && !mineK && o.coinche && holdsContract(hand, k, level, rng)) return { kind: 'coinche' };
  const choice =
    level === 'fort'
      ? simulateBid(c, me, rng)
      : (() => {
          const b = bestTrump(hand);
          return { s: b.s, p: sure(b.v, b.s) + (rng() - 0.5) * NOISE[level] };
        })();
  // the partner's bid: supported with my Aces and top trumps in his suit, or my own suit if much better
  const partnerBid = [...c.speeches].reverse().find(x => x.kind === 'bid' && x.by === partner) as
    { value: number; suit: Trump } | undefined;
  if (partnerBid && k && mineK) return supportPartner(hand, partnerBid, k, o);
  const value = worth(choice.p);
  if (value && o.values.includes(value) && !(k && team(c, k.by) === team(c, me)))
    return { kind: 'bid', value, suit: choice.s };
  if (
    value &&
    level !== 'facile' &&
    o.values.includes(CAPOT) &&
    isSuit(choice.s) &&
    hand.every(x => (x.s === choice.s ? true : x.r === 14)) &&
    hand.filter(x => x.s === choice.s).length >= 5
  )
    return { kind: 'bid', value: CAPOT, suit: choice.s };
  return { kind: 'pass' };
}
