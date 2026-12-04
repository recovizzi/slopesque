// End-to-end, la Coinche in the extension's panel (openspec: card-games, Coinche): one player and three robots. My
// hand only, the bidding bar (a value, a suit), the contract announced, a card played, the trick sent to its winner,
// the deal's count, the rules with the cards drawn; then the capot and a coinche (coinche/bids.mjs).
process.env.ROBOT_DELAY_MS ??= '300';
const { admin, check, failures, onTop, player, shot, shown, startServer, stopServer, until } =
  await import('./lib.mjs');
const { coincheBids } = await import('./coinche/bids.mjs');
const { refusedToast } = await import('./cards/toast.mjs');
const { checkSides, takeSeatAgain } = await import('./cards/seating.mjs');

await startServer();
const key = admin('rooms:create', '--name', 'Coinche (e2e)').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)[0];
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

await frame.locator('[data-name="text"]').fill('/activity cartes coinche');
await frame.locator('[data-name="text"]').press('Enter');
await frame.locator('.bar .avatar').click();
await frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
await frame.locator('.drawer-right').getByLabel('Distribution').selectOption('classic');
check(
  await until(
    async () => (await frame.locator('.drawer-right .note', { hasText: 'Comme à table' }).count()) === 1,
    4000,
  ),
  "Partie: the deal « à l'ancienne » chosen (tricks gathered, cut, dealt by packets)",
);
await shot(page, '39-coinche-settings');
await frame.locator('.drawer-right [aria-label="Fermer"]').click();
await takeSeatAgain(frame, 'coinche'); // seat 1, mine again
await frame.getByRole('button', { name: 'Distribuer' }).click();
await frame.locator('.cg-hand .in-hand').first().waitFor();
await checkSides(frame, 'coinche', 4); // seat 4 (the dealer) on my left, my partner across, seat 2 (after me) on my right
await shot(page, '39b-coinche-seats');
check(await until(async () => (await frame.locator('.cg-hand .in-hand').count()) === 8), 'my 8 cards');
check((await frame.locator('.co-board').count()) === 1, 'the score of both teams');
check((await frame.locator('.cg-seat .co-team', { hasText: 'Partenaire' }).count()) === 1, 'my partner across, marked');

// the bidding: on my turn I bid 80 in my longest suit if nobody did, else I pass
let bidSeen = false;
for (let k = 0; k < 40; k++) {
  if (
    (await frame.locator('.cards-game.coinche .cg-hand .is-off').count()) ||
    (await frame.locator('.tarot-trick .on-table').count())
  )
    break;
  if (await frame.locator('[data-action="co-value"]').count()) {
    if (!bidSeen) {
      bidSeen = true;
      const v80 = frame.locator('[data-action="co-value"][data-v="80"]:not([disabled])');
      if (await v80.count()) {
        check(
          (await frame.locator('[data-action="co-suit"][data-v="SA"]').count()) === 1 &&
            (await frame.locator('[data-action="co-suit"][data-v="TA"]').count()) === 1,
          'the bidding offers « Sans atout » and « Tout atout » beside the suits',
        );
        await v80.click();
        await frame.locator('[data-action="co-suit"][data-v="H"]').click();
        check(
          /Annoncer 80/.test((await frame.locator('[data-action="co-bid"]').textContent()) ?? ''),
          'the bid button says it: « Annoncer 80 ♥ »',
        );
        await shot(page, '40-coinche-bid');
        await frame.locator('[data-action="co-bid"]').click();
        await page.waitForTimeout(400);
        continue;
      }
    }
    await frame.locator('[data-action="co-pass"]').first().click();
  } else if (await frame.locator('[data-action="co-surcoinche"]').count())
    await frame.locator('[data-action="co-pass"]').click();
  await page.waitForTimeout(400);
}
check(bidSeen, 'the bidding bar on my turn');

// the play: my legal card chosen, then played by a second click and by « Jouer » at once — the second refused, its
// Toast above my side, opaque, gone in 3 s (cards/toast.mjs)
let played = false;
for (let k = 0; k < 60 && !played; k++) {
  if (
    (await frame.locator('.cards-game.coinche.my-turn .cg-hand .in-hand:not(.is-off)').count()) &&
    !(await frame.locator('[data-action="co-pass"]').count())
  ) {
    await frame.locator('.cg-hand .in-hand:not(.is-off)').first().click();
    await until(async () => (await frame.locator('.cg-hand .in-hand.is-selected').count()) === 1, 2000);
    const chosen = '.cg-hand .in-hand.is-selected';
    await refusedToast({ page, frame }, 'Coinche', '40b-coinche-refused', chosen, '[data-action="cards-play"]');
    played = true;
  }
  await page.waitForTimeout(400);
}
check(played || (await frame.locator('.co-results').count()) > 0, 'I play a legal card (or the deal ended)');
// the trick on the table — or already gathered: the refused move's Toast takes up to 3 s, time enough for the robots
// to finish the trick; if I won it, it's my lead and the table stays empty until I play (or the deal ended)
check(
  await until(
    async () =>
      (await frame.locator('.tarot-trick .on-table').count()) >= 1 ||
      (await frame.locator('.cards-game.coinche.my-turn').count()) > 0 ||
      (await frame.locator('.co-results').count()) > 0,
    15000,
  ),
  'the trick on the table (or gathered, my lead next)',
);
await shot(page, '41-coinche-trick');

check(
  (await frame.locator('.co-trump').count()) === 1 &&
    /Atout/.test((await frame.locator('.co-trump').textContent()) ?? ''),
  'the trump, readable under the table',
);
// the tricks taken: each player's pile counts them; the last winner's pile shows the last trick when hovered
const taken = async () =>
  frame.evaluate(() =>
    [...document.querySelectorAll('.co-pile b, .won-pile .won-n')].reduce((n, b) => n + Number(b.textContent), 0),
  );
let lastSeen = false;
for (let k = 0; k < 60 && !lastSeen; k++) {
  const c = frame.locator('.cards-game.coinche.my-turn .cg-hand .in-hand:not(.is-off)');
  if (await c.count()) {
    await c
      .first()
      .click({ timeout: 1500 })
      .catch(() => {});
    await c
      .first()
      .click({ timeout: 1500 })
      .catch(() => {});
  }
  if ((await taken()) >= 2 && (await frame.locator('[data-won]').count())) {
    await frame.locator('[data-won]').first().hover();
    lastSeen = await until(async () => (await frame.locator('.co-last .pcard').count()) === 4, 2000);
    if (lastSeen) {
      check(await onTop(frame, '.co-last'), 'the last trick seen again in front of the seats');
      await shown(frame, '.co-last');
      await shot(page, '41b-coinche-last-trick');
    }
    await frame
      .locator('.cg-hand')
      .hover()
      .catch(() => {});
  }
  await page.waitForTimeout(400);
}
check((await taken()) >= 2, `the piles count the tricks taken (${await taken()})`);
check(lastSeen, "the last trick shown again, hovering its winner's pile");
await frame.locator('.co-board').hover();
check(
  await until(
    async () => (await frame.locator('.co-board-body').evaluate(e => e.getBoundingClientRect().width)) > 40,
    2000,
  ),
  'the score: a drawer opened when hovered',
);
await shot(page, '41c-coinche-score');

// I play to the end of the deal: its count in the foreground, « Continuer » for the next one
const countTop = onTop(frame, '.co-results', { watch: 2500, wait: 600000 }); // over the last trick and its flights
for (let k = 0; k < 120 && !(await frame.locator('.cg-overlay').count()); k++) {
  const c = frame.locator('.cards-game.coinche.my-turn .cg-hand .in-hand:not(.is-off)');
  if (await c.count()) {
    await c
      .first()
      .click({ timeout: 1500 })
      .catch(() => {});
    await c
      .first()
      .click({ timeout: 1500 })
      .catch(() => {});
  }
  await page.waitForTimeout(400);
}
check(
  (await frame.locator('.cg-overlay .co-results').count()) === 1,
  "the deal's count in the foreground: contract made or fallen, each team's points, the score sheet",
);
check(
  (await frame.locator('.cg-overlay [data-action="co-next"]').count()) === 1 &&
    (await until(async () => /^\d+$/.test((await frame.locator('[data-countdown]').textContent()) ?? ''), 2500)),
  'its « Continuer » and the time left',
);
check(
  await countTop,
  'the count in front of the seats, the pile and the cards in flight, all over its panel, from the first frame',
);
check(
  (await frame.locator('.co-results .seat-bot').count()) === 3 &&
    (await frame.locator('.co-results .results-panel-outcome').count()) === 1,
  "each team's players, the robots' icons; the outcome (by how much)",
);
await shown(frame, '.cg-overlay');
await shot(page, '42-coinche-count');
const summary = frame.locator('.co-results .results-panel-summary');
await summary.focus();
await summary.press('Enter');
check(
  await until(async () => await frame.locator('.co-results .results-panel-details').evaluate(e => e.open)),
  'the computation opened from the keyboard (Enter on « Le détail du calcul »)',
);
await shot(page, '42b-coinche-count-details');
await summary.press('Enter');
const dealBefore = await frame.locator('.cg-head .cg-info').textContent();
await frame.locator('[data-action="co-next"]').click();
check(
  await until(
    async () =>
      (await frame.locator('.cg-overlay').count()) === 0 &&
      (await frame.locator('.cg-head .cg-info').textContent()) !== dealBefore,
    10000,
  ),
  'everyone ready (the only player): the next deal',
);
await frame.getByRole('button', { name: 'Quitter la table' }).click();

await frame.locator('[data-action="cards-rules"]').click();
check(
  (await frame.locator('.co-values-rule li').count()) === 32,
  "the rules: the cards' order and points — trump, plain, sans atout, tout atout",
);
await shot(page, '43-coinche-rules');
await frame.locator('.rules [aria-label="Fermer"]').click();

// ---- the bidding bar to its last words: the capot, a coinche (coinche/bids.mjs)
await coincheBids(page, frame);

await A.close();
await stopServer();
console.log(failures() ? `\n${failures()} échec(s).` : '\nTout est bon.');
process.exit(failures() ? 1 : 0);
