// End-to-end, the card table's animations (as the maquette): robots at a human pace (ROBOT_DELAY_MS=400), one player.
// A card flies to the pile (from a seat, from my hand), a Tarot trick stays on the table then goes to its winner, the
// take is announced; then the Tarot where I take (cards/tarot-take.mjs); a table full of players, waiting for a seat
// (cards/waiting.mjs: three more players over Socket.IO). Run after run.mjs (`pnpm e2e`), on the same port.
process.env.ROBOT_DELAY_MS ??= '400';
const { admin, check, failures, onTop, player, shot, shown, startServer, stopServer, until } =
  await import('./lib.mjs');
const { clickable } = await import('./cards/hand.mjs');
const { tarotTake } = await import('./cards/tarot-take.mjs');
const { checkSides, takeSeatAgain } = await import('./cards/seating.mjs');
const { waitForSeat } = await import('./cards/waiting.mjs');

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
  await frame.locator('[data-name="text"]').fill('/activity');
  await frame.locator('[data-name="text"]').press('Enter');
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
    if (viewed) {
      check(await onTop(frame, '.tricks-view'), "a player's tricks seen again in front of the seats");
      await shown(frame, '.tricks-view');
      await shot(page, '23-tarot-tricks-view');
    }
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

// ---- the seats (cards/seating.mjs): at the Tarot, seat 1 taken, left, mine again (« Reprendre ma place »), the pills
// played to the right; another game frees my seat, said in the chat, « Prendre une place » again; the Chat and back
// to the same game too
const say = async line => {
  await frame.locator('[data-name="text"]').fill(line);
  await frame.locator('[data-name="text"]').press('Enter');
};
const title = async () => (await frame.locator('.cg-head .cg-title').first().textContent()) ?? '';
await say('/activity cartes tdc 3');
await until(async () => (await title()).startsWith('Trou du cul'), 8000);
await say('/activity cartes tarot 4');
await until(
  async () => (await title()) === 'Tarot à 4' && (await frame.locator('[data-action="cards-deal"]').count()) === 1,
  8000,
);
await takeSeatAgain(frame, 'tarot');
await frame.locator('[data-action="cards-deal"]').click();
await frame.locator('.cg-hand .in-hand').first().waitFor();
await checkSides(frame, 'tarot', 4);
await shot(page, '24-tarot-seats');
await say('/activity cartes tdc 3');
check(
  await until(async () => (await frame.locator('.msg.sys', { hasText: 'Changement de jeu : les places' }).count()) > 0),
  'another game: every seat freed, said in the chat',
);
check(
  await until(async () => (await frame.locator('.cg-watch [data-action="table-join"]').count()) === 1),
  'another game: no longer seated, « Prendre une place » again',
);
// the Chat, then the same game: the seats free again (openspec: fix-seating-order, « Prendre une place »)
await frame.locator('.cg-watch [data-action="table-join"]').click();
await frame.locator('.cg-watch [data-action="table-leave"]').waitFor();
await say('/activity chat');
check(
  await until(
    async () =>
      (await frame
        .locator('.msg.sys', { hasText: "Changement d'activité : les places de la table de cartes" })
        .count()) > 0,
  ),
  'the Chat: the card seats freed, said in the chat',
);
await say('/activity cartes tdc 3');
check(
  await until(
    async () =>
      (await title()).startsWith('Trou du cul') &&
      (await frame.locator('.cg-watch [data-action="table-join"]').count()) === 1 &&
      (await frame.locator('.cg-watch [data-action="table-join"]').textContent()).includes('Prendre une place'),
    8000,
  ),
  'back to the same game: not seated, « Prendre une place » (no seat of mine remembered)',
);

// ---- the Tarot where I take: the contract's seal, the chien, the écart's pile, the chelem; at 5, the King called
await tarotTake(page, frame);

// ---- a table full of players (cards/waiting.mjs): one more seat before the deal, waiting for the next round during
// one, fewer seats removing the seat I left
await waitForSeat(page, frame, key);

await A.close();
await stopServer();
console.log(failures() ? `\n${failures()} échec(s).` : '\nTout est bon.');
process.exit(failures() ? 1 : 0);
