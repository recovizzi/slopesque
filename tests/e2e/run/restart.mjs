// Jalon 9: the Extension tab, then a server restart during a poll, a poll left open by an activity change, presence.
import { admin, check, shot, startServer, stopServer, until } from '../lib.mjs';
import { say } from './helpers.mjs';
import { awayChecks } from './away.mjs';

export async function restart({ A, a, b, key }) {
  // ---- jalon 9: the shortcut, shown in the Extension tab; « Rester ouvert sur toutes les pages » off by default
  check(
    (await A.sw.evaluate(() => chrome.commands.getAll())).some(c => c.name === 'toggle-panel'),
    'extension: the « toggle-panel » command exists',
  );
  await a.frame.locator('.bar .avatar').click();
  await a.frame.locator('[data-action], .tab', { hasText: 'Extension' }).first().click();
  check(
    await until(async () => (await a.frame.getByText('Raccourci clavier').count()) === 1),
    'extension: the shortcut in the Extension tab',
  );
  check(
    !(await a.frame.getByRole('checkbox', { name: 'Rester ouvert sur toutes les pages' }).isChecked()),
    'extension: « Rester ouvert sur toutes les pages » off by default',
  );
  check(
    await until(
      async () =>
        /^Slopesque \d+\.\d+\.\d+$/.test(
          await a.frame
            .locator('.version-bubble')
            .textContent()
            .catch(() => ''),
        ) &&
        (
          await a.frame
            .locator('.version-server')
            .textContent()
            .catch(() => '')
        ).startsWith('serveur '),
    ),
    "extension: its version in a bubble at the bottom of the tab (and the server's)",
  );
  await shot(a.page, '15-extension-tab');
  await a.frame.locator('.drawer-right [aria-label="Fermer"]').click();

  // the server restarts during a poll: the panels say « Reconnexion… », then come back with the chat kept; the poll is
  // lost, said in a window (once)
  await say(b.frame, '/activity sondage');
  await b.frame
    .getByRole('button', { name: 'Nouveau sondage' })
    .click({ timeout: 5000 })
    .catch(() => {}); // the last one's results
  await b.frame.locator('[data-poll="question"]').fill('On mange où ?');
  await b.frame.locator('[data-poll="choice"][data-i="0"]').fill('Pizza');
  await b.frame.locator('[data-poll="choice"][data-i="1"]').fill('Sushi');
  await b.frame.getByRole('button', { name: 'Publier le sondage' }).click();
  await a.frame.locator('.poll-option').first().waitFor();
  await stopServer();
  check(
    await until(async () => (await a.frame.getByText('Reconnexion…').count()) === 1, 8000),
    'server down: « Reconnexion… » in the header',
  );
  await startServer();
  check(
    await until(async () => (await a.frame.getByText('Reconnexion…').count()) === 0, 15000),
    'server back: reconnected',
  );
  check(
    await until(
      async () =>
        (
          await a.frame
            .locator('.notice-modal')
            .textContent()
            .catch(() => '')
        ).includes('le sondage'),
      8000,
    ),
    'server back: « Partie perdue » — the poll that was open, cancelled, said in a window',
  );
  await shot(a.page, '17-game-lost');
  await a.frame.getByRole('button', { name: 'Compris' }).click();
  await b.frame.getByRole('button', { name: 'Compris' }).click();
  check(
    (await a.frame.locator('.notice-modal').count()) === 0 && (await a.frame.locator('.poll-option').count()) === 0,
    'server back: the poll back to its first step, the window read once',
  );
  await say(b.frame, '/activity chat');
  check(
    await until(async () => (await a.frame.locator('.chat-stage .msg', { hasText: 'merci' }).count()) === 1, 8000),
    'server back: the chat kept',
  );
  await b.frame.locator('.chat-stage .chat').waitFor(); // B's chat moved from the drawer to the stage: its field is a new one

  // a poll still open when the activity changes: it goes on in the chat, answered there, its results shown there
  await say(b.frame, '/activity sondage');
  await b.frame
    .getByRole('button', { name: 'Nouveau sondage' })
    .click({ timeout: 3000 })
    .catch(() => {});
  await b.frame.locator('[data-poll="question"]').fill('Film ce soir ?');
  await b.frame.locator('[data-poll="choice"][data-i="0"]').fill('Comédie');
  await b.frame.locator('[data-poll="choice"][data-i="1"]').fill('Horreur');
  await b.frame.getByRole('button', { name: 'Publier le sondage' }).click();
  await a.frame.locator('.poll-option').first().waitFor();
  await say(b.frame, '/activity chat');
  check(
    await until(
      async () => (await a.frame.locator('.chat-poll.is-open', { hasText: 'Film ce soir ?' }).count()) === 1,
      8000,
    ),
    'activity changed during a poll: it goes on in the chat',
  );
  await a.frame.locator('.chat-poll .poll-option').first().click();
  await shot(a.page, '18a-poll-in-chat');
  await a.frame.locator('.chat-poll').getByRole('button', { name: 'Valider ma réponse' }).click();
  check(
    await until(
      async () =>
        (await a.frame.locator('.chat-poll.is-over').count()) === 1 &&
        (await a.frame.locator('.chat-poll .chat-poll-count').textContent()).includes('Terminé'),
      8000,
    ),
    'the poll in the chat: answered there, closed when everyone answered, its results in the message',
  );
  await shot(a.page, '18b-poll-in-chat-results');
  await a.frame.locator('[name="text"]').fill('toujours là ?');
  await a.frame.locator('[name="text"]').press('Enter');
  check(
    await until(async () => (await b.frame.locator('.msg', { hasText: 'toujours là' }).count()) === 1, 8000),
    'after the restart, messages go through again',
  );

  // B takes a 20-letter wide pseudo, then closes his panel: after the 15 s grace, A sees him away
  const LONG = 'W'.repeat(20);
  await b.frame.locator('.bar .avatar').click();
  await b.frame.locator('.drawer-right [name="pseudo"]').fill(LONG);
  await b.frame.locator('.drawer-right [name="pseudo"]').press('Enter');
  await b.frame.locator('.drawer-right [aria-label="Fermer"]').click();
  const wide = a.frame.locator('.person', { hasText: LONG });
  check(await until(async () => (await wide.count()) === 1), 'the 20-letter pseudo reaches the players list');
  await b.page.close();
  check(
    await until(async () => (await wide.locator('.presence').count()) === 1, 25000),
    'B gone: away for A after the 15 s grace',
  );
  await shot(a.page, '04-presence');
  await awayChecks({ a, wide, LONG });

  admin('rooms:delete', key, '--yes');
  check(
    await until(async () => (await a.frame.getByText('Salon inconnu').count()) === 1),
    'the admin deletes the room: « Salon inconnu »',
  );
}
