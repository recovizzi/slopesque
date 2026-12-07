// Tarot scoring: the taker's side, the Petit au bout, the count of the deal (marks, poignées, chelem), and the count
// step by step (what the results show: the same steps make the mark).
import { BIDS, CHELEM, HANDFUL_POINTS, NEED, isBout, points, type Tarot, type TPlay, type TResult } from './cards.js';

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

/** The Excuse's exchange, for the taker's camp (FFT): played before the last trick into a trick the other camp took,
 *  its camp keeps it and gives the trick's winners a half-point card — −0,5 when it is the taker's camp's, +0,5 when
 *  the defence's, else 0. Counted in points: the cards stay in the piles as played. */
export function excuseExchange(t: Tarot) {
  const side = sideOf(t),
    lastW = t.winners.at(-1),
    last = lastW ? t.tricks[lastW]!.at(-1) : undefined;
  for (const [w, tricks] of Object.entries(t.tricks))
    for (const tr of tricks) {
      const ex = tr.find(p => p.card.kind === 'excuse');
      if (ex && tr !== last && side(ex.by) !== side(w)) return side(ex.by) ? -0.5 : 0.5;
    }
  return 0;
}

/** The deal's value step by step, signed for the taker (negative when he fell): the contract's base (25) and the gap
 *  to the points to make (rounded), the Petit au bout (±10), all of them × the contract's multiplier (`deal`); then the
 *  poignées and the chelem, not multiplied. `score` is their sum: the result's `score`. */
export function scoreSteps(r: Pick<TResult, 'bid' | 'won' | 'made' | 'need' | 'petit' | 'handfuls' | 'chelem'>) {
  const sign = r.won ? 1 : -1,
    gap = Math.round(Math.abs(r.made - r.need)),
    mult = BIDS[r.bid].mult,
    base = sign * 25,
    ecart = sign * gap,
    petit = r.petit === 'taker' ? 10 : r.petit === 'defense' ? -10 : 0,
    deal = (base + ecart + petit) * mult;
  return {
    gap,
    base,
    ecart,
    petit,
    mult,
    deal,
    handfuls: r.handfuls,
    chelem: r.chelem,
    score: deal + r.handfuls + r.chelem,
  };
}

/** How many times each one gets the deal's score (the marks add up to 0): each defender −1; the partner +1; the taker
 *  the rest (at 4: 3; at 5 with a partner: 2; at 5 alone: 4). */
export function markShares(players: number, partner: boolean) {
  const defenders = players - 1 - (partner ? 1 : 0);
  return { taker: defenders - (partner ? 1 : 0), partner: partner ? 1 : 0, defender: -1, defenders };
}

export function count(t: Tarot) {
  const taker = t.taker!,
    bidT = t.bid!,
    partner = t.partner && t.partner !== taker ? t.partner : null;
  const mine = [
    ...t.won[taker]!,
    ...(partner ? t.won[partner]! : []),
    ...(BIDS[bidT].dog === 'defence' ? [] : t.ecart),
  ];
  const bouts = mine.filter(isBout).length,
    need = NEED[bouts]!,
    made = points(mine) + excuseExchange(t),
    won = made >= need!,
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
  const { score } = scoreSteps({ bid: bidT, won, made, need, petit, handfuls, chelem }),
    shares = markShares(t.seats.length, !!partner);
  const marks = Object.fromEntries(
    t.seats.map(id => [id, (id === taker ? shares.taker : id === partner ? shares.partner : shares.defender) * score]),
  );
  t.result = { taker, partner, bid: bidT, bouts, need, made, won, score, marks, petit, handfuls, chelem };
  t.phase = 'done';
  t.turn = null;
}
