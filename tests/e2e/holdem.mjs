// End-to-end, the Texas Hold'em in the extension's panel (openspec: card-games, Texas Hold'em): one player and robots
// at a human pace. My two cards only, the button and the blinds, the betting bar (its sizes say the amounts), the
// board turned over, the showdown, the rules with the hands drawn, the host ends the game: places and points.
// Run after run.mjs (`pnpm e2e`), on the same port.
// The robots at the real pace (the default 900 ms): the server's pauses then last as long as the table's animations
// (× ROBOT_DELAY_MS / 900); faster, the table falls behind and goes on to the next hand without showing who took the pot.
process.env.ROBOT_DELAY_MS ??= '900';
const { admin, check, failures, onTop, player, shot, shown, startServer, stopServer, until } =
  await import('./lib.mjs');
const { refusedToast } = await import('./cards/toast.mjs');
const { checkSides, takeSeatAgain } = await import('./cards/seating.mjs');

await startServer();
const key = admin('rooms:create', '--name', 'Poker (e2e)').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)[0];
const A = await player('dark');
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

// /activity cartes holdem 4 (a number written: at once, no window), 1 000 chips
await frame.locator('[data-name="text"]').fill('/activity cartes holdem 4');
await frame.locator('[data-name="text"]').press('Enter');
await frame.locator('.bar .avatar').click();
await frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
const drawer = frame.locator('.drawer-right');
await until(async () => (await drawer.getByRole('combobox', { name: 'Jeu', exact: true }).inputValue()) === 'holdem'); // the Hold'em reached the panel
await drawer.getByLabel('Joueurs').selectOption('4');
await until(async () => (await drawer.getByLabel('Joueurs').inputValue()) === '4'); // taken by the server
await drawer.getByLabel('Tapis de départ').selectOption('1000');
await until(async () => (await drawer.getByLabel('Tapis de départ').inputValue()) === '1000');
check(
  (await frame.locator('.drawer-right').getByLabel('Montée des blindes').count()) === 1,
  "Partie: the Hold'em's settings (seats, chips, blinds, robots)",
);
await shot(page, '30-holdem-settings');
await frame.locator('.drawer-right [aria-label="Fermer"]').click();

await takeSeatAgain(frame, 'holdem'); // seat 1, mine again
await frame.getByRole('button', { name: 'Distribuer' }).click();
await frame.locator('.hd-hole .pcard').first().waitFor();
await checkSides(frame, 'holdem', 4); // played to the left: seat 2 (after me) on my left
const myCards = await frame
  .locator('.hd-hole .pcard svg')
  .evaluateAll(els => els.map(e => e.getAttribute('aria-label')));
check(myCards.length === 2 && myCards.every(Boolean), `my two cards, face up (${myCards.join(', ')})`);
check((await frame.locator('.hd-place .hd-holes .back').count()) >= 4, "the others' cards: backs");
check(
  (await frame.locator('.hd-pos.dealer').count()) === 1 &&
    (await frame.locator('.hd-pos', { hasText: 'GB' }).count()) === 1,
  'the button and the big blind shown',
);

// the flights, seen as they happen (cards from the deck, chips to the felt, to the pot, to the winner)
await frame.evaluate(() => {
  globalThis.__fly = 0;
  new MutationObserver(ms => {
    for (const m of ms)
      for (const n of m.addedNodes) if (n instanceof HTMLElement && n.classList.contains('hd-fly')) globalThis.__fly++;
  }).observe(document.body, { childList: true, subtree: true });
});
check((await frame.locator('[data-deck]').count()) === 1, 'the deck on the felt');
check(
  await until(async () => (await frame.locator('.hd-bet-spot .hd-chips').count()) >= 1, 8000),
  'the blinds in chips under their players',
);

// my move on my turn: check, or call a small bet (a tenth of my bank at most), else fold — I never risk all my chips:
// a player out of chips would end the game (no seat left to a player), and the host ends it below
const num = t => Number((t ?? '').replace(/\D/g, '')) || 0;
async function myMove() {
  const bar = frame.locator('.hd-actions[data-mine]');
  if (!(await bar.count())) return;
  const check = bar.locator('[data-action="holdem-check"]'),
    call = bar.locator('[data-action="holdem-call"]');
  if (await check.count()) {
    await check.click({ timeout: 1500 });
    return;
  }
  const owe = num(await call.textContent({ timeout: 1500 })),
    bank = num(await frame.locator('.hd-me .hd-stack').textContent({ timeout: 1500 }));
  await (owe * 10 <= bank ? call : bar.locator('[data-action="holdem-fold"]')).click({ timeout: 1500 });
}
// I keep playing while waiting for something to happen at the table
const playing = (cond, ms = 60000) =>
  until(async () => {
    if (await cond()) return true;
    await myMove().catch(() => {});
    return false;
  }, ms);

// my turn: I click my chips (they go to my bet), the button says the amount; then I clear them
const chips = frame.locator('[data-action="holdem-chip"]:not([disabled])'),
  bet = frame.locator('[data-action="holdem-bet"]');
const sawBar = await playing(
  async () => (await frame.locator('.hd-actions[data-mine]').count()) > 0 && (await chips.count()) >= 2,
);
check(sawBar, 'my chips in piles, clickable on my turn');
if (sawBar) {
  const red = frame.locator('[data-action="holdem-chip"][data-v="25"]:not([disabled])');
  const chip = async () => ((await red.count()) ? red : chips).first().click();
  for (let n = 0; n < 4; n++) await chip(); // four red chips (25): 100 more
  // a robot raised before: under what calling or the minimum raise asks (« Relance minimum : 140 »), more chips
  for (let n = 0; n < 200 && (await bet.isDisabled()); n++) await chip();
  const label = (await bet.textContent())?.trim() ?? '';
  check(
    /^(Relancer à|Miser|Tapis|Suivre) [\d\s ]+$/.test(label),
    `my clicked chips make a bet, its button says the amount (« ${label} »)`,
  );
  check(
    (await frame.locator('.hd-bet-spot.mine .hd-chips.is-pending').count()) === 1,
    'the clicked chips wait on the felt under me',
  );
  await shot(page, '31-holdem-my-turn');
  await frame.locator('[data-action="holdem-clear"]').click();
}
const sawFlop = await playing(async () => (await frame.locator('.hd-board .pcard').count()) >= 3);
check(sawFlop, 'the flop turned over');
check(
  (await frame.evaluate(() => globalThis.__fly)) > 0,
  `pieces fly on the table (${await frame.evaluate(() => globalThis.__fly)})`,
);
if (sawFlop) {
  await page.waitForTimeout(1200);
  await shot(page, '32-holdem-flop');
}

// my move sent twice (check, else fold), the second refused: its Toast above my side, opaque, gone in 3 s; best on a
// turn with my hand named on the bottom line (« Tu as : … »)
const mine = '.hd-actions[data-mine]',
  myTurn = async () => (await frame.locator(mine).count()) > 0;
const atTurn =
  (await playing(async () => (await myTurn()) && (await frame.locator('.hd-holding').count()) > 0, 40000)) ||
  (await playing(myTurn));
if (atTurn) {
  const move = (await frame.locator(`${mine} [data-action="holdem-check"]`).count()) ? 'check' : 'fold';
  await refusedToast({ page, frame }, "Hold'em", '32b-holdem-refused', `${mine} [data-action="holdem-${move}"]`);
} else check(false, "Hold'em: my turn, for a move sent twice");

// the showdown or a hand won: the pots and who took them
check(
  await playing(async () => (await frame.locator('.announce-box.hd-win').count()) > 0),
  "the hand's end in the foreground: the winner, his cards + the board, the hand's name",
);
await shot(page, '33a-holdem-winning-hand');
check(
  (await frame.locator('.hd-win .hd-win-card').count()) >= 2 &&
    (await frame.locator('.hd-win .ann-bid').textContent())?.trim().length > 0,
  'the winning cards and the hand named',
);
check(
  await playing(async () => (await frame.locator('.hd-awards li').count()) > 0),
  'then the pot goes to the winner: who took it',
);
await shot(page, '33-holdem-pot');
check(
  await playing(async () => (await frame.locator('.seat-crown').count()) >= 1),
  'a crown on the biggest bank (once the banks differ)',
);

// the rules: the hands drawn, strongest first
await frame.locator('[data-action="cards-rules"]').click();
check((await frame.locator('.hd-ranks li').count()) === 10, 'the rules: the 10 hands, drawn');
await shot(page, '34-holdem-rules');
await frame.locator('.rules [aria-label="Fermer"]').click();

// the host ends the game: places and points
await frame.locator('.bar .avatar').click();
await frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
await frame.getByRole('button', { name: 'Terminer la partie' }).click();
const confirmEnd = frame.getByRole('alertdialog', { name: 'Terminer la partie ?' });
check(
  await until(async () => (await confirmEnd.count()) === 1),
  'the end of the game asks for confirmation (ConfirmDialog, not the browser)',
);
const endTop = onTop(frame, '.hd-results', { watch: 4000, wait: 30000 }); // the last flights under the results
await confirmEnd.getByRole('button', { name: 'Terminer la partie' }).click();
await frame.locator('.drawer-right [aria-label="Fermer"]').click();
check(
  await until(async () => (await frame.locator('.hd-results li').count()) === 4, 15000),
  'the game ended: 4 places',
);
check(
  (await frame.locator('.hd-results .pts', { hasText: '+' }).count()) === 1,
  "my place's points (the robots: none)",
);
await until(
  async () =>
    (await frame.locator('.announce-box').count()) === 0 && (await frame.locator('.drawer-right').count()) === 0,
  6000,
);
check(
  await endTop,
  'the places in front of the seats and the chips in flight, all over their panel, from the first frame',
);
check(await onTop(frame, '.hd-results'), 'the places in front of the seats, the announcements gone');
check(
  (await frame.locator('.hd-results .seat-bot').count()) === 3 &&
    (await frame.locator('.hd-results .results-panel-outcome', { hasText: /^Partie en \d+ mains?$/ }).count()) === 1,
  "the robots' icons after their names; the outcome: the hands played",
);
await shown(frame, '.cg-overlay');
await shot(page, '35-holdem-end');

await A.close();
await stopServer();
console.log(failures() ? `\n${failures()} échec(s).` : '\nTout est bon.');
process.exit(failures() ? 1 : 0);
