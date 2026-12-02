// Jalon 7: the Trou du cul (A plays, robots on the free seats), then the Tarot at 5.
import { check, onTop, shot, shown, until } from '../lib.mjs';
import { png, say } from './helpers.mjs';

export async function cards({ a, b }) {
  // ---- jalon 7: the Trou du cul (A plays, robots on the free seats)
  await say(b.frame, '/activity');
  await b.frame.locator('.act-tile', { hasText: 'Cartes' }).click();
  await b.frame.locator('.act-format', { hasText: 'Trou du cul' }).click();
  await b.frame.locator('.bar .avatar').click();
  await b.frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
  check(
    await until(
      async () => (await b.frame.locator('.drawer-right').getByLabel('Joueurs').locator('option').count()) === 6,
      5000,
    ),
    'cards: the Trou du cul offers 3 to 8 players',
  );
  await b.frame.locator('.drawer-right').getByLabel('Joueurs').selectOption('3');
  await until(async () => (await b.frame.locator('.drawer-right').getByLabel('Joueurs').inputValue()) === '3'); // taken by the server
  await b.frame.locator('.drawer-right [aria-label="Fermer"]').click();
  await a.frame.getByRole('button', { name: 'Prendre une place' }).click(); // seated before the deal: the robots wait
  check(
    await until(async () => (await a.frame.locator('.person, .rank-row', { hasText: 'spectateur' }).count()) === 0),
    'cards: seated, A is a player (not a spectator)',
  );
  check(
    await until(async () => (await b.frame.locator('.cg-seat', { hasText: 'Léa' }).count()) === 1),
    'cards: before the deal, B sees A at the table at once',
  );
  await b.frame.getByRole('button', { name: 'Distribuer' }).click();
  check(
    await until(async () => (await a.frame.locator('.cg-hand .in-hand').count()) >= 17, 8000),
    'cards: A sees his hand in a fan',
  );
  check(
    (await a.frame.locator('.cg-seat').count()) === 2 && (await a.frame.locator('.cg-seat .seat-bot').count()) === 2,
    'cards: two robots on the free seats',
  );
  check((await b.frame.locator('.cg-hand').count()) === 0, 'cards: B (not seated) sees no hand');
  await say(b.frame, '/effet hammer Léa');
  check(
    await until(async () => (await b.frame.locator('.fx-spot.on-seat').count()) === 1, 3000),
    "/effet hammer Léa: on Léa's place at the table (B watches)",
  );
  await b.page.waitForTimeout(3200);
  await shot(a.page, '13-cards');
  // the results over the whole table from their first frame: the last cards still landing on the pile under them
  const tdcTop = onTop(a.frame, '.cg-results', { watch: 2500, wait: 60000 });
  await a.frame.getByRole('button', { name: 'Quitter la table' }).click();
  check(
    await until(async () => (await a.frame.locator('.cg-results').count()) === 1, 30000),
    'cards: A left, the robots finished the round',
  );
  check(
    await until(async () => (await a.frame.locator('.cg-results li', { hasText: 'Toi' }).count()) === 1),
    "cards: the round's points stay A's (last player of his seat)",
  );
  check(
    await tdcTop,
    'cards: the results in front of the seats, the pile and the cards in flight, all over their panel, from the first frame',
  );
  check(
    (await a.frame.locator('.cg-results .seat-bot[aria-label="Robot"]').count()) >= 1,
    "cards: a robot's icon after its name in the results",
  );
  await shown(a.frame, '.cg-overlay');
  await shot(a.page, '14-cards-results');
  await a.frame.locator('[data-action="table-join"]').click();
  check(
    await until(
      async () =>
        (await b.frame.locator('.msg.sys', { hasText: 'reprend sa place' }).count()) >= 1 ||
        (await b.frame.locator('.msg.sys', { hasText: 'prend la place' }).count()) >= 1,
      8000,
    ),
    'cards: A takes a seat back',
  );
  // the Tarot at 5: A plays his own hand (bids, cards), robots on the four other seats
  await say(b.frame, '/activity');
  await b.frame.locator('.act-tile', { hasText: 'Cartes' }).click();
  await b.frame.locator('.act-format', { hasText: 'Tarot' }).click();
  await b.frame.locator('.bar .avatar').click();
  await b.frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
  check(
    await until(
      async () =>
        (await b.frame.locator('.drawer-right').getByRole('combobox', { name: 'Jeu', exact: true }).inputValue()) ===
          'tarot' && (await b.frame.locator('.drawer-right').getByLabel('Joueurs').locator('option').count()) === 2,
    ),
    'cards: the Tarot offers 4 or 5 players only',
  );
  await b.frame.locator('.drawer-right').getByLabel('Joueurs').selectOption('5');
  // the trumps dressed by the host: a picture named after its number goes on that trump, for everyone
  const art = b.page.waitForEvent('filechooser');
  await b.frame.getByRole('button', { name: 'Importer des images…' }).click();
  await (
    await art
  ).setFiles([{ name: 'atout-7.png', mimeType: 'image/png', buffer: await png(b.frame, 300, 420, '#7b2cbf') }]);
  check(
    await until(async () => (await b.frame.locator('.trump-slot svg.has-art').count()) === 1, 10000),
    'Tarot: the host dresses the 7 of trumps with a picture (by its file name)',
  );
  await shot(b.page, '14a-trump-art');
  await a.frame.locator('.bar .avatar').click();
  await a.frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
  check(
    await until(async () => (await a.frame.locator('.drawer-right .trump-view svg.has-art').count()) === 1),
    "Tarot: A sees the host's picture on the 7 (Partie, read only)",
  );
  await shot(a.page, '14a-partie-read-only');
  await a.frame.locator('.drawer-right [aria-label="Fermer"]').click();
  await b.frame.locator('.drawer-right [aria-label="Fermer"]').click();
  check(
    await until(async () => (await b.frame.locator('.cg-title').textContent()) === 'Tarot à 5'),
    'cards: the game, then its number of players in Partie',
  );
  if (await a.frame.getByRole('button', { name: 'Prendre une place' }).count())
    await a.frame.getByRole('button', { name: 'Prendre une place' }).click();
  await b.frame.getByRole('button', { name: 'Distribuer' }).click();
  check(
    await until(async () => (await a.frame.locator('.cg-hand .in-hand').count()) === 15, 8000),
    'Tarot à 5: A sees his 15 cards',
  );
  await shot(a.page, '14b-tarot');
  const tarotTop = onTop(a.frame, '.tarot-results', { watch: 3000, wait: 80000 }); // the last trick gathered under it
  await a.frame.getByRole('button', { name: 'Quitter la table' }).click();
  check(
    await until(async () => (await a.frame.locator('.cg-results').count()) === 1, 40000),
    'Tarot à 5: the robots finish the deal (honest: on what their seat may see)',
  );
  check(
    await tarotTop,
    'Tarot à 5: the count in front of the two rows of seats, the last trick and its flights, from the first frame',
  );
  check(
    (await a.frame.locator('.tarot-results .seat-bot').count()) >= 1 &&
      (await a.frame.locator('.tarot-results .results-panel-outcome').count()) === 1 &&
      (await a.frame.locator('.tarot-results > .result-steps > .result-step').count()) === 3,
    "Tarot à 5: the robots' icons, the outcome, the short breakdown (contract, to make, made)",
  );
  check(
    !/\(25 \+|=/.test((await a.frame.locator('.tarot-results').textContent()) ?? ''),
    'Tarot à 5: no formula in the results',
  );
  await shown(a.frame, '.cg-overlay');
  await shot(a.page, '14c-tarot-done');
  // « Cartes » chosen alone (Partie → Activité) resumes the table's game, not the Trou du cul (openspec:
  // update-chat-commands)
  await b.frame.locator('.bar .avatar').click();
  await b.frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
  const activity = b.frame.locator('.drawer-right').getByRole('combobox', { name: 'Activité', exact: true });
  await activity.selectOption('wheel');
  check(await until(async () => (await activity.inputValue()) === 'wheel'), 'Partie → Activité: the Roulette');
  await activity.selectOption('cards');
  check(
    await until(
      async () =>
        (await b.frame.locator('.drawer-right').getByRole('combobox', { name: 'Jeu', exact: true }).inputValue()) ===
          'tarot' && (await b.frame.locator('.drawer-right').getByLabel('Joueurs').inputValue()) === '5',
    ),
    "Partie → Activité → Cartes: the table's game back (the Tarot at 5), not the Trou du cul",
  );
  await shot(b.page, '14d-cards-resumed');
  await b.frame.locator('.drawer-right [aria-label="Fermer"]').click();
  check(
    await until(async () => (await b.frame.locator('.cg-title').textContent()) === 'Tarot à 5'),
    "Cartes alone: the Tarot's table at 5",
  );
  // the window on the cards (openspec: update-chat-commands, decisions 8 and 9): the Tarot played, marked « en cours »,
  // greyed at 5 with its reason; at 4 it can be chosen again
  await say(b.frame, '/activity cartes');
  const tarotRow = b.frame.locator('.act-format-row', { hasText: 'Tarot' });
  check(
    await until(
      async () =>
        (await tarotRow.locator('.act-format-now').count()) === 1 &&
        (await tarotRow.locator('.act-format').isDisabled()) &&
        (await tarotRow.textContent()).includes('En cours à 5 joueurs : choisis un autre nombre pour changer.'),
    ),
    'the window: the Tarot played marked « en cours », greyed at 5 with its reason',
  );
  await shot(b.page, '14e-tarot-en-cours');
  await tarotRow.locator('[data-seats="4"]').click();
  check(
    await until(async () => !(await tarotRow.locator('.act-format').isDisabled())),
    'the window: the Tarot at 4 can be chosen while the Tarot at 5 is played',
  );
  await b.frame.locator('.act-format', { hasText: 'Trou du cul' }).click();
  check(
    await until(async () => (await b.frame.locator('.msg.sys', { hasText: 'Manche 1 :' }).count()) === 0),
    'chat: a new card session, the lines of the earlier ones no longer shown',
  );
}
