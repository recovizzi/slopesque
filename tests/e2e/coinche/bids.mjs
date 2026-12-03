// End-to-end, la Coinche's bidding bar to its last words (openspec refactor-architecture, card-games « Barre d'enchères
// de la Coinche »): the capot bid (the stack of chips, then a trump), and a coinche on an opponent's bid. No deal is
// forced: a fresh table each time (another game chosen in between cancels the round). The capot is open on my first
// turn unless a robot said it (never seen); a coinche needs an opponent's bid when my turn comes: tables follow one
// another until one does.
import { Coinche } from '@slopesque/engines';
import { check, shot, until } from '../lib.mjs';

export async function coincheBids(page, frame) {
  const count = sel => frame.locator(sel).count(),
    text = async sel => (await frame.locator(sel).first().textContent()) ?? '';
  const say = async line => {
    await frame.locator('[data-name="text"]').fill(line);
    await frame.locator('[data-name="text"]').press('Enter');
  };
  /** A fresh Coinche table, me seated, dealt. */
  async function fresh() {
    await say('/activity cartes tdc 4'); // another game: the Coinche's round cancelled
    await until(async () => (await text('.cg-head .cg-title')).startsWith('Trou du cul'), 8000);
    await say('/activity cartes coinche');
    await until(
      async () =>
        (await text('.cg-head .cg-title')).startsWith('Coinche') && (await count('[data-action="cards-deal"]')) === 1,
      8000,
    );
    if (await count('.cg-watch [data-action="table-join"]')) await frame.locator('[data-action="table-join"]').click();
    if (!(await until(async () => !(await count('[data-action="table-join"]')), 4000))) return false;
    await frame.locator('[data-action="cards-deal"]').click();
    return until(async () => (await count('.cg-hand .in-hand')) === 8, 8000);
  }
  /** Waits for my turn to bid (true) or the bidding's end (false). */
  const myTurn = async () =>
    (await until(async () => (await count('[data-action="co-value"]')) + (await count('.co-trump')) > 0, 20000)) &&
    (await count('[data-action="co-value"]')) > 0;

  // ---- the capot: the stack, a trump, « Annoncer Capot ♠ »; the contract under the table
  let capot = false;
  for (let k = 0; k < 4 && !capot; k++) {
    if (!(await fresh()) || !(await myTurn())) continue;
    const stack = frame.locator(`[data-action="co-value"][data-v="${Coinche.CAPOT}"]:not([disabled])`);
    if (!(await stack.count())) continue;
    await stack.click();
    await frame.locator('[data-action="co-suit"][data-v="S"]').click();
    check(
      (await stack.getAttribute('aria-pressed')) === 'true' &&
        /Annoncer Capot/.test(await text('[data-action="co-bid"]')),
      'the capot: its stack of chips pressed, a trump, « Annoncer Capot ♠ »',
    );
    await shot(page, '40b-coinche-capot');
    await frame.locator('[data-action="co-bid"]').click();
    // the opponents may coinche it (my answer: pass), never bid over it
    capot = await until(async () => {
      if (await count('[data-action="co-surcoinche"]')) await frame.locator('[data-action="co-pass"]').click();
      return /capot pour Toi/.test(await text('.co-trump'));
    }, 20000);
  }
  check(capot, 'the capot said: the contract under the table (« capot pour Toi »)');

  // ---- a coinche: an opponent's bid on my turn; « Coincher » ends the bidding, the contract doubled
  let coinched = false;
  for (let k = 0; k < 10 && !coinched; k++) {
    if (!(await fresh())) continue;
    for (let turn = 0; turn < 12 && (await myTurn()); turn++) {
      if (await count('[data-action="co-coinche"]')) {
        await frame.locator('[data-action="co-coinche"]').click();
        coinched = await until(async () => /coinché/.test(await text('.co-trump')), 20000);
        break;
      }
      await frame.locator('[data-action="co-pass"]').first().click();
      await until(async () => !(await count('[data-action="co-value"]')), 3000);
    }
  }
  check(coinched, "a coinche on an opponent's bid: the bidding over, the contract coinché");
  if (coinched) await shot(page, '40c-coinche-coinched');
}
