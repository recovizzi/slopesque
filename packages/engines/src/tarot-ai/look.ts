// Tarot robots, « fort »: the rest of the deal played on possible deals (perfect-information Monte Carlo).
import { isBout, legal, points, winner, type TCard, type Tarot } from '../tarot.js';
import { high, is21, isPetit, low, color, type Rng } from './base.js';
import { unseen, type Memory } from './memory.js';
import { playByRules } from './rules.js';

// ------------------------------------------------------------------ fort: the rest of the deal, on possible deals
/** A full deal consistent with what this seat saw: the unseen cards given to the others (and to the hidden écart or
 *  chien), each where it can be (no suit someone failed to follow, no trump above what he refused to play). */
function sample(m: Memory, rng: Rng): Tarot | null {
  const { t, me } = m;
  const others = t.seats.filter(x => x !== me);
  const need: Record<string, number> = Object.fromEntries(others.map(x => [x, t.hands[x]!.length]));
  const hidden = t.phase === 'play' ? t.ecart.filter(c => !c.r).length : 0; // the écart (or chien) I haven't seen
  const pile = '#'; // the écart or chien nobody (but the taker) has seen
  if (hidden) need[pile] = hidden;
  const fixed: Record<string, TCard[]> = Object.fromEntries([...others, pile].map(x => [x, []]));
  const free = unseen(m);
  const placeOf = new Map<string, string>();
  for (const [x, h] of Object.entries(t.handfuls))
    if (x !== me) for (const c of h.cards) if (free.some(f => f.id === c.id)) placeOf.set(c.id, x);
  for (let tries = 0; tries < 30; tries++) {
    const left = { ...need },
      hands: Record<string, TCard[]> = Object.fromEntries(Object.keys(fixed).map(x => [x, [] as TCard[]]));
    const cards = [...free].sort(() => rng() - 0.5);
    let ok = true;
    for (const c of cards) {
      const forced = placeOf.get(c.id);
      const shown = t.shownChien.some(s => s.id === c.id) && t.taker && t.taker !== me;
      const can = forced
        ? [forced]
        : Object.keys(left).filter(
            x =>
              left[x]! > 0 &&
              (x === pile
                ? t.bid === 'sans' || t.bid === 'contre' || (!(c.kind === 'suit' && c.r === 14) && !isBout(c))
                : !(shown && x !== t.taker) &&
                  (tries > 20 || (!m.voids[x]!.has(color(c) ?? 'T') && !(c.kind === 'trump' && c.r > m.trumpCap[x]!)))),
          );
      const shownCan = shown ? can.filter(x => x === t.taker || x === pile) : can;
      const pick = shownCan.length ? shownCan : can;
      if (!pick.length) {
        ok = false;
        break;
      }
      const x = pick[Math.floor(rng() * pick.length)]!;
      if ((left[x] ?? 0) <= 0) {
        ok = false;
        break;
      }
      hands[x]!.push(c);
      left[x]!--;
    }
    if (!ok || Object.values(left).some(n => n !== 0)) continue;
    const world: Tarot = {
      ...t,
      hands: { ...Object.fromEntries(others.map(x => [x, hands[x]!])), [me]: [...m.hand] },
      trick: t.trick.map(p => ({ ...p })),
      won: Object.fromEntries(Object.entries(t.won).map(([k, v]) => [k, [...v]])),
      tricks: Object.fromEntries(Object.entries(t.tricks).map(([k, v]) => [k, [...v]])),
      winners: [...t.winners],
      started: [...t.started],
      ecart: hidden ? hands[pile]! : [...t.ecart],
    };
    if (t.called && !t.partner) {
      // the partner, in this world: whoever got the called card
      const holder = t.seats.find(x => world.hands[x]!.some(c => c.id === t.called!.id));
      world.partner = holder ?? null;
    }
    return world;
  }
  return null;
}

/** A quick play for the simulations (everything visible): win cheaply when the other side leads it, load a trick of
 *  one's side when last, else give the least. */
function quick(w: Tarot, x: string, rng: Rng): TCard {
  const cards = legal(w, x),
    side = (y: string) => y === w.taker || y === w.partner;
  if (cards.length === 1) return cards[0]!;
  if (!w.trick.length) {
    const tr = cards.filter(c => c.kind === 'trump' && !isPetit(c));
    if (side(x) && tr.length > 2) return high(tr);
    const pool = cards.filter(c => c.kind === 'suit');
    return pool.length ? (rng() < 0.5 ? low(pool) : pool[Math.floor(rng() * pool.length)]!) : low(cards);
  }
  const win = winner(w.trick),
    last = w.trick.length === w.seats.length - 1;
  if (side(win) === side(x))
    return last
      ? high(
          cards.filter(c => c.kind !== 'excuse' && !is21(c)).length
            ? cards.filter(c => c.kind !== 'excuse' && !is21(c))
            : cards,
        )
      : low(cards);
  const beat = cards.filter(c => winner([...w.trick, { by: x, card: c }]) === x && !isPetit(c));
  return beat.length ? low(beat) : low(cards.filter(c => !isPetit(c)).length ? cards.filter(c => !isPetit(c)) : cards);
}

/** The rest of a deal played quickly; my side's card points at the end (with the Petit au bout). */
function rollout(w: Tarot, me: string, rng: Rng, play: (w: Tarot, id: string, c: TCard) => boolean) {
  for (let k = 0; k < 400 && w.phase === 'play'; k++) {
    const x = w.turn!;
    if (!play(w, x, quick(w, x, rng))) break;
  }
  const side = (y: string) => y === w.taker || y === w.partner,
    mine = side(me);
  const taken = w.seats.filter(x => side(x) === mine).flatMap(x => w.won[x]!);
  return points(taken) + (w.result?.petit ? ((w.result.petit === 'taker') === mine ? 10 : -10) : 0);
}

export function playByLooking(
  m: Memory,
  rng: Rng,
  play: (w: Tarot, id: string, c: TCard) => boolean,
  worlds = 24,
): TCard {
  const cards = legal(m.t, m.me);
  if (cards.length === 1) return cards[0]!;
  const total = new Map<string, number>(cards.map(c => [c.id, 0]));
  let n = 0;
  for (let k = 0; k < worlds; k++) {
    const w0 = sample(m, rng);
    if (!w0) continue;
    n++;
    for (const c of cards) {
      const w = structuredClone(w0);
      if (
        !play(
          w,
          m.me,
          w.hands[m.me]!.find(x => x.id === c.id)!,
        )
      )
        continue;
      total.set(c.id, total.get(c.id)! + rollout(w, m.me, rng, play));
    }
  }
  if (!n) return playByRules(m, rng);
  const rules = playByRules(m, rng); // the rules break the ties (and stay when the simulations agree)
  const best = Math.max(...total.values());
  const top = cards.filter(c => total.get(c.id)! >= best - 0.5 * n);
  return top.some(c => c.id === rules.id) ? rules : top[0]!;
}
