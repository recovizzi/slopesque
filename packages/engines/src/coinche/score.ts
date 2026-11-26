import { points } from './cards.js';
import { team } from './seats.js';
import { CAPOT, type Coinche } from './types.js';

export const round10 = (x: number) => Math.round(x / 10) * 10;

export function count(c: Coinche) {
  const k = c.contract!,
    trump = k.suit,
    attack = team(c, k.by),
    defense = (1 - attack) as 0 | 1;
  const pts: [number, number] = [0, 0];
  for (const s of c.seats) for (const tr of c.tricks[s]!) for (const p of tr) pts[team(c, s)] += points(p.card, trump);
  pts[team(c, c.winners.at(-1)!)] += 10; // dix de der
  const all = ([0, 1] as const).find(t => c.winners.every(w => team(c, w) === t)) ?? null;
  if (all !== null) {
    pts[all] = 250;
    pts[(1 - all) as 0 | 1] = 0;
  }
  const bt = c.belote.by ? team(c, c.belote.by) : null,
    bel = (t: 0 | 1) => (bt === t ? 20 : 0);
  const made = k.value === CAPOT ? all === attack : pts[attack] + bel(attack) >= Math.max(k.value, 82);
  const score: [number, number] = [0, 0];
  if (k.value === CAPOT) {
    score[made ? attack : defense] = 500 * k.mult;
    score[attack] += bel(attack);
    score[defense] += bel(defense);
  } else if (made) {
    score[attack] = round10(pts[attack]) + k.value * k.mult + bel(attack);
    score[defense] = round10(pts[defense]) + bel(defense);
  } else {
    score[attack] = bel(attack);
    score[defense] = 160 + k.value * k.mult + bel(defense);
  }
  c.result = { attack, contract: { ...k }, points: pts, belote: bt, made, score, capot: all };
  c.scores = [c.scores[0] + score[0], c.scores[1] + score[1]];
  c.history.push({ deal: c.deal, contract: { ...k }, score });
  c.phase = 'done';
  c.turn = null;
  if (Math.max(...c.scores) >= c.target && c.scores[0] !== c.scores[1]) {
    c.over = true;
    c.winner = c.scores[0] > c.scores[1] ? 0 : 1;
  }
}

/** Everyone passed: the deal is noted (nothing scored) before the next one. */
export function passedOut(c: Coinche) {
  if (c.phase === 'done' && !c.result) c.history.push({ deal: c.deal, contract: null, score: [0, 0] });
}
