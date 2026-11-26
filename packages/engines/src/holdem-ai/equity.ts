// Hold'em robots: the chances to win (Monte Carlo), what the opponents' bets tell, and the draws.
import { deck, evaluate, type HCard, type Holdem } from '../holdem.js';
import type { Rng } from '../ai-levels.js';
import { chen } from './chen.js';

const IDS = deck().map(c => c.id);
const cardOf = new Map(deck().map(c => [c.id, c]));

/** The chances to win (a tie counts its share), dealing the hidden cards `iters` times. `keep(seat, hole)` may refuse
 *  a hand an opponent would not play that way (« fort »: their bets tell something). */
export function equity(
  v: Holdem,
  me: string,
  iters: number,
  rng: Rng,
  keep?: (seat: string, hole: HCard[]) => boolean,
) {
  const mine = v.holes[me]!,
    board = v.board,
    opp = v.inHand.filter(s => s !== me && !v.folded.includes(s));
  const known = new Set([...mine, ...board].map(c => c.id));
  const rest = IDS.filter(id => !known.has(id)).map(id => cardOf.get(id)!);
  let total = 0;
  for (let it = 0; it < iters; it++) {
    const pool = [...rest];
    let k = 0;
    const draw = () => {
      const j = k + Math.floor(rng() * (pool.length - k));
      [pool[k], pool[j]] = [pool[j]!, pool[k]!];
      return pool[k++]!;
    };
    const hands: HCard[][] = [];
    for (const s of opp) {
      let h = [draw(), draw()];
      for (let tries = 0; keep && tries < 6 && !keep(s, h); tries++) {
        k -= 2;
        h = [draw(), draw()];
      } // another guess
      hands.push(h);
    }
    const full = [...board];
    while (full.length < 5) full.push(draw());
    const my = evaluate([...mine, ...full]).score;
    let best = true,
      ties = 0;
    for (const h of hands) {
      const sc = evaluate([...h, ...full]).score;
      if (sc > my) {
        best = false;
        break;
      }
      if (sc === my) ties++;
    }
    if (best) total += 1 / (ties + 1);
  }
  return total / iters;
}

/** How each opponent played this hand: raised preflop, bet or raised after, only called. */
function reads(v: Holdem) {
  const r: Record<string, { pre: number; post: number }> = {};
  for (const l of v.log) {
    const x = (r[l.by] ??= { pre: 0, post: 0 });
    if (l.act === 'raise' || l.act === 'bet' || l.act === 'allin') {
      if (l.street === 'preflop') x.pre++;
      else x.post++;
    }
  }
  return r;
}

/** « fort »: a hand an opponent would have played this way (a raiser has good cards, a bettor after the flop has
 *  something on the board), kept more often. */
export function keeper(v: Holdem, rng: Rng) {
  const r = reads(v);
  return (s: string, h: HCard[]) => {
    const x = r[s];
    if (!x) return true;
    const c = chen(h[0]!, h[1]!);
    if (x.pre >= 2 && c < 10) return rng() < 0.1;
    if (x.pre === 1 && c < 7) return rng() < 0.3;
    if (x.post && v.board.length >= 3) {
      const e = evaluate([...h, ...v.board]),
        boardOnly = evaluate(v.board.length >= 5 ? v.board : [...v.board]).cat;
      if (e.cat <= boardOnly && !draws(h, v.board)) return rng() < 0.35;
    }
    return true;
  };
}
/** A flush or straight draw with these cards. */
export function draws(h: HCard[], board: HCard[]) {
  const all = [...h, ...board];
  if (['S', 'H', 'D', 'C'].some(s => all.filter(c => c.s === s).length === 4 && h.some(c => c.s === s))) return true;
  let bits = 0;
  for (const c of all) bits |= 1 << c.r;
  if (bits & (1 << 14)) bits |= 2;
  for (let lo = 1; lo <= 10; lo++)
    if (
      ((bits >> lo) & 31)
        .toString(2)
        .split('')
        .filter(x => x === '1').length >= 4
    )
      return true;
  return false;
}
