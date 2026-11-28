// Tarot scoring: the taker's side, the Petit au bout, the count of the deal (marks, poignées, chelem).
import { BIDS, CHELEM, HANDFUL_POINTS, NEED, isBout, points, type Tarot, type TPlay } from './cards.js';

/** The taker's side (himself, his partner) or the defence: true for the taker's. */
export const sideOf = (t: Tarot) => (x: string) => x === t.taker || (!!t.partner && x === t.partner);
const hasPetit = (trick: TPlay[]) => trick.some(p => p.card.kind === 'trump' && p.card.r === 1);

/** The Petit au bout: in the last trick (or, a chelem won with the Excuse, in the one before): the side that took it. */
function petitAuBout(t: Tarot): 'taker' | 'defense' | null {
  const side = sideOf(t),
    lastW = t.winners.at(-1)!,
    lastTrick = t.tricks[lastW]!.at(-1)!;
  if (hasPetit(lastTrick)) return side(lastW) ? 'taker' : 'defense';
  if (lastTrick[0]!.card.kind === 'excuse' && t.winners.length > 1) {
    const prevW = t.winners.at(-2)!,
      prev = t.tricks[prevW]!.filter(tr => tr !== lastTrick).at(-1);
    if (prev && hasPetit(prev) && side(prevW) === side(lastW)) return side(prevW) ? 'taker' : 'defense';
  }
  return null;
}

export function count(t: Tarot) {
  const taker = t.taker!,
    bidT = t.bid!,
    partner = t.partner && t.partner !== taker ? t.partner : null,
    mult = BIDS[bidT].mult;
  const mine = [...t.won[taker], ...(partner ? t.won[partner] : []), ...(BIDS[bidT].dog === 'defence' ? [] : t.ecart)];
  const bouts = mine.filter(isBout).length,
    need = NEED[bouts],
    made = points(mine),
    won = made >= need,
    sign = won ? 1 : -1;
  const petit = petitAuBout(t),
    side = sideOf(t);
  const handfuls = Object.values(t.handfuls).reduce((n, h) => n + HANDFUL_POINTS[h.level - 1]!, 0) * sign; // to the side that won
  const all = t.winners.every(side),
    none = t.winners.every(x => !side(x));
  const chelem = all
    ? t.chelem
      ? CHELEM.announced
      : CHELEM.made
    : (t.chelem ? CHELEM.missed : 0) + (none ? CHELEM.lost : 0);
  const score =
    (sign * (25 + Math.round(Math.abs(made - need))) + (petit === 'taker' ? 10 : petit === 'defense' ? -10 : 0)) *
      mult +
    handfuls +
    chelem;
  const defenders = t.seats.length - 1 - (partner ? 1 : 0); // the marks add up to 0
  const marks = Object.fromEntries(
    t.seats.map(id => [id, id === taker ? (defenders - (partner ? 1 : 0)) * score : id === partner ? score : -score]),
  );
  t.result = { taker, partner, bid: bidT, bouts, need, made, won, score, marks, petit, handfuls, chelem };
  t.phase = 'done';
  t.turn = null;
}
