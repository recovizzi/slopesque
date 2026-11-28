// The Coinche's count: each team's points from its tricks, the contract made or fallen, and what each team scores —
// part by part (what the results show: the same parts make the score).
import { points } from './cards.js';
import { team } from './seats.js';
import { CAPOT, type Coinche, type Contract, type DealResult } from './types.js';

export const round10 = (x: number) => Math.round(x / 10) * 10;
/** The bidders' points to make (with their belote): the bid, and more than half (82) at least (the capot: every
 *  trick). */
export const needOf = (k: Pick<Contract, 'value'>) => Math.max(k.value, 82);

/** By how much the bidders made (≥ 0) or missed (< 0) their contract, their belote counted; the capot: null (all the
 *  tricks, or not). */
export const margin = (r: Pick<DealResult, 'attack' | 'contract' | 'points' | 'belote'>) =>
  r.contract.value === CAPOT ? null : r.points[r.attack] + (r.belote === r.attack ? 20 : 0) - needOf(r.contract);

/** A part of a team's score: its tricks' points rounded to ten (`cards`), the contract × its multiplier (`contract`),
 *  the 160 the defence scores when the bidders fall (`fallen`), the capot (`capot`, × its multiplier), its belote. */
export interface ScorePart {
  kind: 'cards' | 'contract' | 'fallen' | 'capot' | 'belote';
  value: number;
}

/** What each team scores, part by part (an empty list: nothing); the score is their sum. */
export function scoreParts(r: Omit<DealResult, 'score' | 'capot'>): [ScorePart[], ScorePart[]] {
  const k = r.contract,
    a = r.attack,
    d = (1 - a) as 0 | 1;
  const parts: [ScorePart[], ScorePart[]] = [[], []];
  if (k.value === CAPOT) parts[r.made ? a : d].push({ kind: 'capot', value: 500 * k.mult });
  else if (r.made) {
    parts[a].push({ kind: 'cards', value: round10(r.points[a]) }, { kind: 'contract', value: k.value * k.mult });
    parts[d].push({ kind: 'cards', value: round10(r.points[d]) });
  } else parts[d].push({ kind: 'fallen', value: 160 }, { kind: 'contract', value: k.value * k.mult });
  if (r.belote !== null) parts[r.belote].push({ kind: 'belote', value: 20 });
  return parts;
}
const total = (ps: ScorePart[]) => ps.reduce((n, p) => n + p.value, 0);

export function count(c: Coinche) {
  const k = c.contract!,
    trump = k.suit,
    attack = team(c, k.by);
  const pts: [number, number] = [0, 0];
  for (const s of c.seats) for (const tr of c.tricks[s]!) for (const p of tr) pts[team(c, s)] += points(p.card, trump);
  pts[team(c, c.winners.at(-1)!)] += 10; // dix de der
  const all = ([0, 1] as const).find(t => c.winners.every(w => team(c, w) === t)) ?? null;
  if (all !== null) {
    pts[all] = 250;
    pts[(1 - all) as 0 | 1] = 0;
  }
  const bt = c.belote.by ? team(c, c.belote.by) : null;
  const made = k.value === CAPOT ? all === attack : margin({ attack, contract: k, points: pts, belote: bt })! >= 0;
  const parts = scoreParts({ attack, contract: k, points: pts, belote: bt, made });
  const score: [number, number] = [total(parts[0]), total(parts[1])];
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
