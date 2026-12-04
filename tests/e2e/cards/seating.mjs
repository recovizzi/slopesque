// End-to-end, the seats (openspec: fix-seating-order, card-games « Prendre une place », « Ordre du jeu autour de la
// table »): a seat taken, left, then taken again is mine again (« Reprendre ma place »: the last seat I held, nobody
// seated there since), and the pills around mine are drawn in the game's direction of play (CARD_DIRECTIONS: the
// seat after mine on the right at the Tarot and the Coinche, on the left at the Hold'em and the Trou du cul).
import { CARD_DIRECTIONS } from '@slopesque/shared';
import { check, until } from '../lib.mjs';

/** The other seats' pills, left to right. */
export const pills = frame =>
  frame.locator('.cg-table .cg-seats [data-seat]').evaluateAll(ns => ns.map(n => n.getAttribute('data-seat')));

/** The pills a player at `me` should see, left to right, at a table of `n` seats (s0…) played to `direction`. */
export function around(n, me, direction) {
  const table = Array.from({ length: n }, (_, i) => `s${i}`),
    i = table.indexOf(me),
    after = [...table.slice(i + 1), ...table.slice(0, i)];
  return direction === 'left' ? after : after.reverse();
}

/** Before the deal: « Prendre une place », « Quitter la table », then « Reprendre ma place »: seat 1, mine again (a
 *  seat never held, seat 2, is not given to me). */
export async function takeSeatAgain(frame, game) {
  const join = frame.locator('.cg-watch [data-action="table-join"]'),
    leave = frame.locator('.cg-watch [data-action="table-leave"]');
  await join.click();
  await leave.waitFor();
  await leave.click();
  await join.waitFor();
  check(
    await until(async () => ((await join.textContent()) ?? '').includes('Reprendre ma place')),
    `${game}: back after leaving — « Reprendre ma place » (${await join.textContent()})`,
  );
  await join.click();
  await leave.waitFor();
}

/** Dealt, seated at seat 1 again (takeSeatAgain): the pills read in the game's direction from it. */
export async function checkSides(frame, game, n) {
  const want = around(n, 's0', CARD_DIRECTIONS[game]);
  const ok = await until(async () => JSON.stringify(await pills(frame)) === JSON.stringify(want), 8000);
  check(
    ok,
    `${game}: seated at seat 1 again (mine, held before), the pills ${want.join(', ')} left to right — ` +
      `the seat after mine on the ${CARD_DIRECTIONS[game] === 'right' ? 'right' : 'left'} (${(await pills(frame)).join(', ')})`,
  );
}
