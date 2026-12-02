// The Sondage app (openspec: add-poll-app), right after it opened in run/apps.mjs: A writes a poll in its composer —
// the room's settings for a start, « Envoi dans le chat » —, sends it; B sees it in the chat (« Sondage de … », its
// pills), A's chat in the left drawer too; the form blank again, its duration and secret kept.
import { check, shot, until } from '../lib.mjs';

export async function appPoll({ a, b }) {
  const f = a.frame,
    pane = f.locator('.app-pane[data-app="poll"]');
  check(
    (await pane.getByRole('heading', { name: 'Nouveau sondage' }).count()) === 1 &&
      (await pane.getByRole('heading', { name: 'Envoi dans le chat' }).count()) === 1,
    'apps: the Sondage is the composer (« Nouveau sondage », « Envoi dans le chat »)',
  );
  const question = 'On joue à quoi ce soir ?';
  await pane.locator('[data-poll="question"]').fill(question);
  await pane.locator('[data-poll="choice"][data-i="0"]').fill('Tarot');
  await pane.locator('[data-poll="choice"][data-i="1"]').fill('Coinche');
  await pane.locator('[data-poll="seconds"]').selectOption('900');
  await pane.getByRole('checkbox', { name: 'Résultats secrets' }).check();
  check(
    (await pane.locator('.poll-composer-summary').textContent()).startsWith(
      'Ouvert 15 min dans le chat · validé à partir de',
    ),
    'apps: the summary under the button follows the settings (15 min)',
  );
  await shot(a.page, '40c-apps-poll-composer');
  await pane.getByRole('button', { name: 'Envoyer dans le chat' }).click();
  const theirs = b.frame.locator('.chat-poll', { hasText: question }),
    mine = f.locator('.drawer-left .chat-poll', { hasText: question });
  check(
    await until(
      async () =>
        (await theirs.count()) === 1 &&
        (await theirs.locator('.chat-poll-by').textContent()).startsWith('Sondage de ') &&
        (await theirs.locator('.chat-poll-pills').textContent()).includes('Résultats secrets') &&
        (await mine.locator('.chat-poll-by').textContent()) === 'Ton sondage · Choix définis',
      8000,
    ),
    "apps: « Envoyer dans le chat » — B sees the poll in the chat, A in the drawer's chat (« Ton sondage »)",
  );
  check(
    (await pane.locator('[data-poll="question"]').inputValue()) === '' &&
      (await pane.locator('[data-poll="choice"][data-i="0"]').inputValue()) === '' &&
      (await pane.locator('[data-poll="seconds"]').inputValue()) === '900' &&
      (await pane.getByRole('checkbox', { name: 'Résultats secrets' }).isChecked()),
    'apps: the form blank again, its duration and secret kept',
  );
  await theirs.scrollIntoViewIfNeeded();
  await shot(b.page, '40c-apps-poll-sent');
  await mine.getByRole('button', { name: 'Terminer le sondage' }).click();
  check(
    await until(async () => (await theirs.locator('.chat-poll-count').count()) === 1, 8000),
    'apps: its author ends it from the chat',
  );
}
