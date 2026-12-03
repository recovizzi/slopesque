// End-to-end, the Tarot where I take, through the real panel (openspec refactor-architecture, card-games: « Barre
// d'enchères du Tarot », « L'écart sous le tapis », « Confirmer un chelem », « Le Roi appelé dans ma main »). No deal
// is forced and the server has no hook for it: a fresh table — another game chosen in between cancels the round, so the
// next deal follows none — seats me first (the first free seat), and the first seat bids first and leads. I say Garde:
// the robots rarely go higher (a Garde sans or contre: another fresh table). At 5, a fresh table until my hand holds a
// King, so that « seul » is seen. A poignée needs 10 trumps (8 at 5) in a random hand: looked at when one comes; its
// rules and its piece are covered by the unit tests (web TarotAnnounces.test.tsx, engines tarot.test.ts).
import { check, shot, until } from '../lib.mjs';
import { clickCard } from './hand.mjs';

const KINGS = ['S14', 'H14', 'D14', 'C14'].map(id => `.cg-hand [data-card="${id}"]`).join(', ');

export async function tarotTake(page, frame) {
  const count = sel => frame.locator(sel).count(),
    text = async sel => (await frame.locator(sel).first().textContent()) ?? '',
    chat = async words => frame.locator('.msg.sys', { hasText: words }).count();
  const say = async line => {
    await frame.locator('[data-name="text"]').fill(line);
    await frame.locator('[data-name="text"]').press('Enter');
  };
  // the seals pressed on the contract cards, seen as they come (the bidding may end within a second)
  await frame.evaluate(() => {
    const seals = (globalThis.__seals = { deal: 0, cancel: 0 });
    new MutationObserver(ms => {
      for (const m of ms)
        for (const n of m.addedNodes)
          if (n instanceof Element && n.closest('[data-action="tarot-bid"]')) {
            if (n.matches('.stamp-round') || n.querySelector('.stamp-round')) seals.deal++;
            if (n.matches('.stamp-band') || n.querySelector('.stamp-band')) seals.cancel++;
          }
    }).observe(document.body, { childList: true, subtree: true });
  });
  const seals = () => frame.evaluate(() => globalThis.__seals);

  /** A fresh Tarot table at `n`, me in the first seat, dealt: true once my turn to bid comes. */
  async function fresh(n) {
    await say('/activity cartes tdc 3'); // another game (the table's 3 seats): the Tarot's round cancelled
    await until(async () => (await text('.cg-head .cg-title')).startsWith('Trou du cul'), 8000);
    await say(`/activity cartes tarot ${n}`);
    await until(
      async () =>
        (await text('.cg-head .cg-title')) === `Tarot à ${n}` && (await count('[data-action="cards-deal"]')) === 1,
      8000,
    );
    if (await count('.cg-watch [data-action="table-join"]')) await frame.locator('[data-action="table-join"]').click();
    if (!(await until(async () => !(await count('[data-action="table-join"]')), 4000))) return false;
    await frame.locator('[data-action="cards-deal"]').click();
    return until(async () => (await count('[data-action="tarot-bid"][data-v="garde"]:not([disabled])')) === 1, 8000);
  }
  /** Garde said; true when I took (the bidding over, my turn to call or to make my écart). */
  async function garde(phase) {
    const before = (await seals()).deal;
    await frame.locator('[data-action="tarot-bid"][data-v="garde"]').click();
    const sealed = await until(async () => (await seals()).deal > before, 3000);
    return { sealed, took: await until(async () => (await count(phase)) > 0, 15000) };
  }

  // ---- at 4: Garde, the DEAL seal on my card; the chien in my hand, the écart's pile, then a chelem
  let took = false,
    sealed = false;
  for (let k = 0; k < 6 && !took; k++) if (await fresh(4)) ({ took, sealed } = await garde('.tarot-ecart'));
  check(sealed, 'Tarot: my contract card played — its DEAL seal on it');
  check(took, 'Tarot: I take (Garde) — my turn to make my écart');
  if (took) {
    check(
      (await count('.cg-hand .in-hand.is-new')) === 6 && /Toi : Garde/.test(await text('.cg-head .cg-info')),
      'Tarot: the chien in my hand (its 6 cards glowing), the contract in the header',
    );
    const pile = frame.locator('.tarot-ecart'),
      placed = () => pile.locator('[data-ecart]').count(),
      label = async () => (await pile.getAttribute('aria-label')) ?? '';
    check(
      (await label()) === 'Ton écart : 0 carte sur 6' && (await pile.locator('.tarot-ecart-free').count()) === 6,
      "Tarot: the écart's pile under the felt — 6 places, empty",
    );
    const fan = frame.locator('.cg-hand .in-hand:not(.is-off)');
    for (let k = 0; k < 4; k++) {
      const n = await placed();
      if (await clickCard(page, fan)) await until(async () => (await placed()) === n + 1, 2000);
    }
    check(
      (await placed()) === 4 &&
        (await label()) === 'Ton écart : 4 cartes sur 6' &&
        /4 \/ 6/.test(await text('.tarot-ecart-count')),
      'Tarot: a card clicked in my hand goes to the pile, counted (4 / 6)',
    );
    // the last card's slide to the pile over (only the endless glows left) before the picture
    await until(() =>
      frame.evaluate(() => document.getAnimations().every(a => a.effect?.getTiming().iterations === Infinity)),
    );
    await shot(page, '24-tarot-ecart');
    const back = await pile.locator('[data-ecart]').first().getAttribute('data-ecart');
    await pile.locator('[data-ecart]').first().click();
    check(
      await until(async () => (await placed()) === 3 && (await count(`.cg-hand [data-card="${back}"]`)) === 1, 2000),
      'Tarot: a card of the pile clicked goes back to my hand',
    );
    for (let k = 0; k < 6 && (await placed()) < 6; k++) {
      const n = await placed();
      if (await clickCard(page, fan)) await until(async () => (await placed()) === n + 1, 2000);
    }
    const go = frame.locator('[data-action="tarot-ecart"]');
    check((await placed()) === 6 && (await go.isEnabled()), "Tarot: the pile full, « Faire l'écart »");
    await go.click();
    check(
      await until(async () => !(await count('.tarot-ecart')) && (await count('.cg-hand .in-hand')) === 18, 5000),
      'Tarot: the écart made — the pile gone, my 18 cards',
    );
    // a poignée, if my hand holds one (random): its piece, the trumps it shows fanned out when hovered
    const poignee = frame.locator('[data-action="tarot-handful"]');
    if (await poignee.count()) {
      await poignee.first().hover();
      check(
        (await poignee.first().locator('.handful-peek-card').count()) >= 10,
        'Tarot: a poignée to show — the trumps it shows fanned out when hovered',
      );
      await shot(page, '27-tarot-handful');
      await frame.locator('.cg-hand').hover();
    } else console.log('  (no poignée in this hand: covered by the unit tests)');
    // first to play: the chelem may be announced, confirmed first
    const chelem = frame.locator('[data-action="tarot-chelem"]');
    check(await until(async () => (await chelem.count()) === 1, 5000), 'Tarot: « Annoncer un chelem » before my lead');
    await chelem.click();
    const ask = frame.locator('.tarot-chelem-confirm');
    check(
      await until(async () =>
        /Tous les plis : \+400 si tu les fais, −200 sinon/.test(await text('.tarot-chelem-confirm')),
      ),
      'Tarot: the chelem asked first — its points from the engine',
    );
    await shot(page, '25-tarot-chelem');
    await ask.getByRole('button', { name: 'Annuler' }).click();
    check(
      await until(async () => !(await count('.tarot-chelem-confirm')) && (await chelem.count()) === 1, 2000),
      'Tarot: « Annuler » — nothing announced',
    );
    await chelem.click();
    await ask.getByRole('button', { name: 'Annoncer le chelem' }).click();
    check(
      await until(async () => (await chat('annonce un chelem')) === 1 && !(await chelem.count()), 4000),
      'Tarot: confirmed — the chelem announced (said in the chat), my lead',
    );
  }

  // ---- at 5: a King of mine to call, « seul » on it; I call another one
  let call = false;
  for (let k = 0; k < 10 && !call; k++) {
    if (!(await fresh(5)) || !(await count(KINGS))) continue; // no King in my hand: another table
    call = (await garde('[data-action="tarot-call"]')).took;
  }
  check(call, 'Tarot at 5: I take — my turn to call a King');
  if (call) {
    const cards = frame.locator('[data-action="tarot-call"]'),
      mine = frame.locator('[data-action="tarot-call"][data-mine]');
    // waited for: the four Kings come in one by one (a one-shot read once caught them still rendering)
    const alone = await until(
      async () =>
        (await cards.count()) === 4 &&
        (await mine.count()) >= 1 &&
        (await mine.locator('.call-alone').count()) === (await mine.count()) &&
        (await frame.locator('[data-action="tarot-call"]:not([data-mine]) .call-alone').count()) === 0 &&
        /est dans ta main : tu joues seul contre 4/.test((await mine.first().getAttribute('aria-label')) ?? ''),
      4000,
    );
    check(alone, 'Tarot at 5: four Kings to call, « seul » on mine (and in its name) only');
    await shot(page, '26-tarot-call');
    await frame.locator('[data-action="tarot-call"]:not([data-mine])').first().click();
    check(
      await until(async () => (await chat('appelle')) >= 1 && /appelle/.test(await text('.cg-head .cg-info')), 5000),
      'Tarot at 5: the King called (the chat, the header), then my écart of 3',
    );
    check(
      await until(async () => (await count('.tarot-ecart[aria-label="Ton écart : 0 carte sur 3"]')) === 1, 8000),
      "Tarot at 5: the écart's pile — 3 places",
    );
  }
}
