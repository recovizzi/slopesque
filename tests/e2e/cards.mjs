// End-to-end, the card table's animations (as the maquette): robots at a human pace (ROBOT_DELAY_MS=400), one player.
// A card flies to the pile (from a seat, from my hand), a Tarot trick stays on the table then goes to its winner, the
// take is announced. Run after run.mjs (`pnpm e2e`), on the same port.
process.env.ROBOT_DELAY_MS ??= '400';
const { admin, check, failures, player, shot, startServer, stopServer, until } = await import('./lib.mjs');

await startServer();
const key = admin('rooms:create', '--name', 'Cartes (e2e)').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)[0];
const A = await player('light');
const { page, frame } = await A.open();
await frame.locator('.room-card.welcome').waitFor();
await frame.getByRole('button', { name: 'Continuer avec ce code' }).click();
await frame.getByRole('button', { name: 'Choisir un salon' }).click();
await frame.getByRole('button', { name: '+ Ajouter' }).click();
await frame.locator('[name="roomKey"]').fill(key);
await frame.locator('.modal').getByRole('button', { name: 'Ajouter' }).click();
await frame.locator('.room-row', { hasText: key }).getByRole('button', { name: 'Rejoindre' }).click();
await frame.locator('.chat-stage .chat').waitFor();
await frame
  .locator('.backdrop')
  .click({ force: true })
  .catch(() => {});

// what the table shows, seen as it happens (a fly lasts 420 ms: too short to poll)
await frame.evaluate(() => {
  const seen = { fly: 0, handFly: 0, gather: 0, take: 0 };
  globalThis.__seen = seen;
  new MutationObserver(ms => {
    for (const m of ms)
      for (const n of m.addedNodes) {
        if (!(n instanceof HTMLElement)) continue;
        if (n.classList.contains('card-fly')) {
          seen.fly++;
          if (n.classList.contains('from-hand')) seen.handFly++;
          if (n.classList.contains('gather')) seen.gather++;
        }
        if (n.querySelector?.('.announce-box.take') || n.classList.contains('announce-box')) seen.take++;
      }
  }).observe(document.body, { childList: true, subtree: true });
});
const seen = () => frame.evaluate(() => globalThis.__seen);
async function pick(format, game, players) {
  await frame.locator('[name="text"]').fill('/activity');
  await frame.locator('[name="text"]').press('Enter');
  await frame.locator('.act-tile', { hasText: 'Cartes' }).click();
  await frame.locator('.act-format', { hasText: format }).click();
  await frame.locator('.bar .avatar').click();
  await frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
  const drawer = frame.locator('.drawer-right');
  await until(async () => (await drawer.getByRole('combobox', { name: 'Jeu', exact: true }).inputValue()) === game); // the game chosen reached the panel
  await drawer.getByLabel('Joueurs').selectOption(String(players));
  await until(async () => (await drawer.getByLabel('Joueurs').inputValue()) === String(players)); // taken by the server
  await frame.locator('.drawer-right [aria-label="Fermer"]').click();
}
/** A card of my hand I can click (the first of `cards` that shows a point), and that point in its box — the fan turns
 *  the cards and each one covers most of the one before it: a fixed point of a card's box (its left edge) may fall on
 *  its neighbour or on the felt, and the click then waits in vain while the table waits for me. Null: none shows. */
const clickable = cards =>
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
const snap = async name => {
  if (await until(async () => (await frame.locator('.card-fly').count()) > 0, 6000)) await shot(page, name);
};

// ---- the Trou du cul at 3: I play my cards, the robots theirs
await pick('Trou du cul', 'tdc', 3);
await frame.getByRole('button', { name: 'Prendre une place' }).click();
await frame.getByRole('button', { name: 'Distribuer' }).click();
await frame.locator('.cg-hand .in-hand').first().waitFor();
await snap('20-tdc-fly');
for (let k = 0; k < 6 && !(await seen()).handFly; k++) {
  // my turns: my strongest card if it can be played, else I pass
  if (!(await until(async () => (await frame.locator('.cards-game.my-turn').count()) === 1, 8000))) break;
  await frame.locator('.cg-hand .in-hand').last().click();
  if (await frame.locator('[data-action="cards-play"]:not([disabled])').count())
    await frame.locator('[data-action="cards-play"]').click();
  else await frame.locator('[data-action="cards-pass"]').click();
  await page.waitForTimeout(900);
}
let s = await seen();
check(s.handFly >= 1, `Trou du cul: my card flies from my hand to the pile (${s.handFly})`);
await frame.getByRole('button', { name: 'Quitter la table' }).click(); // the robots play on (mine too), from their seat
const robots = v => v.fly - v.handFly - v.gather,
  was = robots(s);
check(
  await until(async () => robots(await seen()) >= was + 3, 10000),
  `Trou du cul: the robots' cards fly from their seat to the pile (${robots(await seen())})`,
);

// ---- the Tarot at 4, robots only: the take announced, each trick seen then sent to its winner
await pick('Tarot', 'tarot', 4);
await frame
  .locator('[data-action="table-leave"]')
  .click()
  .catch(() => {});
await frame.getByRole('button', { name: 'Distribuer' }).click();
check(await until(async () => (await seen()).take > 0, 30000), 'Tarot: the take announced over the table');
if (await frame.locator('.announce-box').count()) await shot(page, '21-tarot-take');
check(
  await until(
    async () => (await frame.locator('.cg-pile .on-table').count()) === 4 && (await seen()).gather === 0,
    30000,
  ),
  'Tarot: the trick taken stays on the table a moment (its 4 cards)',
);
await shot(page, '22-tarot-trick');
check(await until(async () => (await seen()).gather >= 4, 3000), 'Tarot: then it goes to its winner');
const start = (await seen()).fly - (await seen()).gather;
check(
  await until(async () => {
    const v = await seen();
    return v.fly - v.gather >= start + 4;
  }, 15000),
  "Tarot: the robots' cards fly to the pile (the next trick too)",
);

// ---- the Tarot at 4, seated: I pass on my turn to bid, play my cards (chosen, then « Jouer »); a player's tricks
// shown when his pile or his pill is hovered; the rules
// (the robots' deal goes on: I take a robot's seat, then the next deals are mine too)
await frame.locator('[data-action="table-join"]').first().click();
let passed = false,
  playedMine = 0,
  viewed = false;
for (let k = 0; k < 500 && !(viewed && passed && playedMine); k++) {
  const deal = frame.locator('[data-action="cards-deal"]:not([disabled])');
  if (await deal.count()) await deal.click({ timeout: 1500 }).catch(() => {});
  const pass = frame.locator('[data-action="tarot-bid"][data-v="pass"]:not([disabled])');
  if (await pass.count()) {
    await pass.click({ timeout: 1500 }).catch(() => {});
    passed = await until(async () => !(await pass.count()), 3000); // said: no longer my turn to bid
  }
  const mine = frame.locator('.cards-game.my-turn .cg-hand .in-hand:not(.is-off)');
  if (!(await frame.locator('[data-action="tarot-bid"]').count()) && (await mine.count())) {
    await page.mouse.move(1, 1); // no card of the fan lifted by the pointer while the point is chosen
    await page.waitForTimeout(250);
    const at = await clickable(mine);
    if (at)
      await mine
        .nth(at.k)
        .click({ timeout: 1500, position: at.position })
        .catch(() => {});
    if (await frame.locator('[data-action="cards-play"]:not([disabled])').count())
      await frame
        .locator('[data-action="cards-play"]')
        .click({ timeout: 1500 })
        .then(() => playedMine++)
        .catch(() => {}); // the table moved on meanwhile (a robot's card, the trick gathered)
  }
  const won = frame.locator('[data-won]');
  if (!viewed && (await won.count())) {
    await won
      .first()
      .hover({ timeout: 1500 })
      .catch(() => {});
    viewed = await until(async () => (await frame.locator('.tricks-view').count()) === 1, 1500);
    if (viewed) await shot(page, '23-tarot-tricks-view');
    await frame
      .locator('.cg-hand')
      .hover()
      .catch(() => {});
  }
  await page.waitForTimeout(300);
}
if (!passed) console.log(`  (the table: ${await frame.locator('.cg-head .cg-info').textContent()})`);
check(passed, 'Tarot: my turn to bid — I pass');
check(playedMine >= 1, `Tarot: a card chosen then played with « Jouer » (${playedMine})`);
check(viewed, "Tarot: a player's tricks shown over the table, his pile or pill hovered");
await frame.locator('[data-action="cards-rules"]').click();
check(await until(async () => (await frame.locator('.rules').count()) === 1), 'Tarot: the rules in a window');
await frame.locator('.rules [aria-label="Fermer"]').click();
await frame
  .locator('[data-action="table-leave"]')
  .click()
  .catch(() => {});

await A.close();
await stopServer();
console.log(failures() ? `\n${failures()} échec(s).` : '\nTout est bon.');
process.exit(failures() ? 1 : 0);
