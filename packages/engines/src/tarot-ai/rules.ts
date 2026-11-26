// Tarot robots, « moyen »: playing a card by the classic rules (leading, winning cheaply, loading, saving the Petit).
import { legal, winner, type TCard, type TPlay } from '../tarot.js';
import { high, is21, isPetit, low, pts, type Color, type Rng } from './base.js';
import { after, canBeat, sure, unseen, type Memory } from './memory.js';

export function playByRules(m: Memory, rng: Rng): TCard {
  const { t, me } = m;
  let cards = legal(t, me);
  if (cards.length === 1) return cards[0]!;
  const ex = cards.find(c => c.kind === 'excuse');
  const left = m.hand.length;
  if (ex && left <= 2 && !t.chelem) return ex;                     // never kept to the last trick (it would be lost)
  const noEx = cards.filter(c => c.kind !== 'excuse');
  if (noEx.length) cards = noEx;
  const trick = t.trick;

  if (!trick.length) return lead(m, cards, rng);

  const w = winner(trick), ours = m.us(w), last = after(t, me).length === 0, value = trick.reduce((s, p) => s + pts(p.card), 0);
  const beat = cards.filter(c => winner([...trick, { by: me, card: c }]) === me);
  if (ours && (last || sure(m, trick))) {
    const petit = cards.find(isPetit), withPetit: TPlay[] = petit ? [...trick, { by: me, card: petit }] : [];
    if (petit && m.us(winner(withPetit)) && (last || sure(m, withPetit))) return petit;   // save the Petit: in a trick my side is sure to take
    const load = cards.filter(c => c.kind === 'suit');
    return load.length ? high(load) : low(cards.filter(c => !is21(c)).length ? cards.filter(c => !is21(c)) : cards);   // load the points
  }
  if (!ours || !sure(m, trick)) {
    // win it if worth it, with a card that stays master (the cheapest), never with the Petit unless it can't be beaten
    const safe = beat.filter(c => !after(t, me).some(x => !m.us(x) && canBeat(m, x, [...trick, { by: me, card: c }])));
    const worth = !ours && (value >= 1 || last || after(t, me).length <= 1);
    const take = safe.filter(c => !isPetit(c) || safe.length === 1);
    if (take.length && (worth || value >= 2.5)) {
      const cheap = take.filter(c => !is21(c));
      if (cheap.length) return low(cheap);
      if (value >= 4) return take.find(is21)!;                   // the 21 for a rich trick
    }
    if (ex && (ours ? false : low(cards).r >= 11 || pts(low(cards)) >= 2.5)) return ex;   // nothing cheap to give: the Excuse
  }
  const give = cards.filter(c => !isPetit(c) && !is21(c));
  return low(give.length ? give : cards);                          // keep the points, the bouts
}

/** Leading a trick: the taker's side draws trumps when it has them, plays its masters; the defence plays a master or a
 *  small card of a long suit, avoiding the colours a taker's opponent cuts. */
function lead(m: Memory, cards: TCard[], rng: Rng): TCard {
  const { t, me } = m, taker = me === t.taker || (!!t.partner && me === t.partner);
  const free = unseen(m), trumps = cards.filter(c => c.kind === 'trump'), outTrumps = free.filter(c => c.kind === 'trump').length;
  const master = cards.filter(c => c.kind === 'suit' && !free.some(f => f.s === c.s && f.r > c.r)
    && t.seats.every(x => x === me || m.us(x) || !m.voids[x]!.has(c.s as Color) || m.voids[x]!.has('T')));
  if (t.chelem === me) return trumps.length ? high(trumps) : master.length ? high(master) : high(cards);
  if (taker && trumps.length >= Math.max(3, outTrumps / 2) && outTrumps > 0) {
    const draw = trumps.filter(c => !isPetit(c) && !is21(c));
    if (draw.length) return high(draw);                            // draw the trumps out
  }
  if (master.length) return high(master);
  const suits = cards.filter(c => c.kind === 'suit');
  if (suits.length) {
    const len = (s?: string) => m.hand.filter(c => c.s === s).length;
    const safe = suits.filter(c => !t.seats.some(x => x !== me && !m.us(x) && m.voids[x]!.has(c.s as Color) && !m.voids[x]!.has('T')));
    const pool = (safe.length ? safe : suits).filter(c => c.r < 11);
    const from = pool.length ? pool : (safe.length ? safe : suits);
    const longest = Math.max(...from.map(c => len(c.s)));
    const choices = from.filter(c => len(c.s) === longest);
    return choices.length > 1 && rng() < 0.3 ? choices[Math.floor(rng() * choices.length)]! : low(choices);
  }
  const plain = trumps.filter(c => !isPetit(c) && !is21(c));
  return plain.length ? low(plain) : low(cards);
}
