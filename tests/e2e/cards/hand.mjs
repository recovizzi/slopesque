// A card of my hand to click, at a point it shows (cards.mjs, cards/tarot-take.mjs).
import { until } from '../wait.mjs';

/** A card of my hand I can click (the first of `cards` that shows a point), and that point in its box — the fan turns
 *  the cards and each one covers most of the one before it: a fixed point of a card's box (its left edge) may fall on
 *  its neighbour or on the felt, and the click then waits in vain while the table waits for me. Null: none shows. */
export const clickable = cards =>
  cards.evaluateAll(els => {
    for (const [k, el] of els.entries()) {
      const r = el.getBoundingClientRect();
      for (let y = 0.4; y <= 0.8; y += 0.1)
        for (let x = 0.04; x <= 0.96; x += 0.04) {
          const px = r.left + r.width * x,
            py = r.top + r.height * y;
          if (document.elementFromPoint(px, py)?.closest('.pcard') === el)
            return { k, position: { x: px - r.left, y: py - r.top } };
        }
    }
    return null;
  });

/** Clicks the first card of `cards` that shows a point (the pointer moved away first: no card of the fan lifted while
 *  the point is chosen); false when none shows or the click did not go. */
export async function clickCard(page, cards) {
  await page.mouse.move(1, 1);
  await page.waitForTimeout(250);
  const at = await clickable(cards);
  if (!at) return false;
  return cards
    .nth(at.k)
    .click({ timeout: 1500, position: at.position })
    .then(() => true)
    .catch(() => false);
}

/** The table as it is drawn now: a text that differs as soon as anything on it moved (a card, a seat, a button). */
export const tableView = frame => frame.evaluate(() => document.querySelector('.cards-game')?.outerHTML ?? '');

/** Plays a table's rounds: `move(k)` once per round, at most `max` rounds, until `done()` holds (checked before each
 *  round); a `move` returning false gives up. After each move it waits for the table to change (`frame`, up to 3 s of
 *  running time: the table may have nothing to show before a robot plays), instead of a fixed pause. */
export async function playUntil(frame, done, move, max) {
  for (let k = 0; k < max && !(await done()); k++) {
    const before = await tableView(frame);
    if ((await move(k)) === false) return;
    await until(async () => (await tableView(frame)) !== before, 3000);
  }
}
