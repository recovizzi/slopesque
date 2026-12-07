// Coinche robots, play by looking (« fort »): the hidden cards dealt many times, the deal played out by the rules.
import { legal, play, team, type CCard, type Coinche } from '../coinche.js';
import type { Rng } from './base.js';
import { remember, unseen, type Memory } from './memory.js';
import { playByRules } from './rules.js';

/** A world: the hidden cards dealt to the others as they may be (their voids kept). */
function sample(m: Memory, rng: Rng): Coinche | null {
  const { c, me } = m,
    others = c.seats.filter(x => x !== me),
    free = unseen(m);
  for (let tries = 0; tries < 40; tries++) {
    const left = Object.fromEntries(others.map(x => [x, c.hands[x]!.length])),
      hands: Record<string, CCard[]> = Object.fromEntries(others.map(x => [x, [] as CCard[]]));
    let ok = true;
    for (const cd of [...free].sort(() => rng() - 0.5)) {
      const can = others.filter(x => left[x]! > 0 && (tries > 30 || !m.voids[x]!.has(cd.s)));
      if (!can.length) {
        ok = false;
        break;
      }
      const x = can[Math.floor(rng() * can.length)]!;
      hands[x]!.push(cd);
      left[x]!--;
    }
    if (!ok || Object.values(left).some(n => n)) continue;
    return {
      ...c,
      hands: { ...hands, [me]: [...m.hand] },
      trick: [...c.trick],
      tricks: Object.fromEntries(Object.entries(c.tricks).map(([k, v]) => [k, [...v]])),
      winners: [...c.winners],
      belote: { ...c.belote },
      contract: { ...c.contract! },
      scores: [...c.scores],
      history: [],
      result: null,
    };
  }
  return null;
}
/** The deal played to its end by the rules, every seat. */
export function playOut(w: Coinche, rng: Rng) {
  for (let k = 0; k < 40 && w.phase === 'play'; k++) {
    const x = w.turn!;
    play(w, x, playByRules(remember(w, x), rng));
  }
}
/** The deal played to its end: what it is worth to my team (its points, the contract made or not). */
function rollout(w: Coinche, me: string, rng: Rng) {
  playOut(w, rng);
  const r = w.result!,
    mine = team(w, me);
  return r.score[mine] - r.score[(1 - mine) as 0 | 1];
}
export function playByLooking(m: Memory, rng: Rng, worlds = 20): CCard {
  const cards = legal(m.c, m.me);
  if (cards.length === 1) return cards[0]!;
  const total = new Map(cards.map(cd => [cd.id, 0]));
  let n = 0;
  for (let k = 0; k < worlds; k++) {
    const w0 = sample(m, rng);
    if (!w0) continue;
    n++;
    for (const cd of cards) {
      const w = structuredClone(w0);
      play(w, m.me, cd);
      total.set(cd.id, total.get(cd.id)! + rollout(w, m.me, rng));
    }
  }
  const rules = playByRules(m, rng);
  if (!n) return rules;
  const best = Math.max(...total.values());
  const top = cards.filter(cd => total.get(cd.id)! >= best - 4 * n); // within 4 points a deal: the rules decide
  return top.some(cd => cd.id === rules.id) ? rules : top.sort((a, b) => total.get(b.id)! - total.get(a.id)!)[0]!;
}
