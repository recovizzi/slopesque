// The Sondage app (openspec: add-poll-app, remove-poll-activity), right after it opened in run/apps.mjs: A writes a poll
// in its composer — 5 min, nominative for a start, « Envoi dans le chat » —, sends it; B sees it in the chat (« Sondage de … », its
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
  check(
    (await pane.locator('[data-poll="seconds"]').inputValue()) === '300' &&
      !(await pane.getByRole('checkbox', { name: 'Résultats secrets' }).isChecked()),
    'apps: its first settings, 5 min and nominative',
  );
  const question = 'On joue à quoi ce soir ?';
  await pane.locator('[data-poll="question"]').fill(question);
  await pane.locator('[data-poll="choice"][data-i="0"]').fill('Tarot');
  await pane.locator('[data-poll="choice"][data-i="1"]').fill('Coinche');
  // the choices reordered: a third choice dragged above the first (the pointer), then moved down at the keyboard
  await pane.getByRole('button', { name: '+ Ajouter un choix' }).click();
  await pane.locator('[data-poll="choice"][data-i="2"]').fill('Poker');
  const choices = () => pane.locator('[data-poll="choice"]').evaluateAll(els => els.map(e => e.value));
  const handles = pane.getByRole('button', { name: 'Déplacer le choix' });
  check((await handles.count()) === 3, 'apps: each choice has a handle on its left (« Déplacer le choix »)');
  await shot(a.page, '40c-apps-poll-handles');
  const grip = await handles.nth(2).boundingBox(),
    top = await handles.nth(0).boundingBox();
  await a.page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await a.page.mouse.down();
  await a.page.mouse.move(grip.x + grip.width / 2, grip.y - 20, { steps: 6 });
  await a.page.mouse.move(top.x + top.width / 2, top.y - 6, { steps: 10 });
  check(
    (await pane.locator('.sort-held').count()) === 1 && (await pane.locator('.sort-aside').count()) === 2,
    'apps: a drag in progress: the row held, the others slide aside',
  );
  await shot(a.page, '40c-apps-poll-dragging');
  await a.page.mouse.up();
  check(
    await until(async () => (await choices()).join('|') === 'Poker|Tarot|Coinche'),
    `apps: dragged by its handle, « Poker » is the first choice (${(await choices()).join('|')})`,
  );
  await handles.nth(0).focus();
  await a.page.keyboard.press('ArrowDown');
  check(
    (await choices()).join('|') === 'Tarot|Poker|Coinche' &&
      (await handles.nth(1).evaluate(e => e === document.activeElement)) &&
      (await pane.getByRole('status').textContent()) === 'Choix 2 sur 3',
    'apps: ↓ on the handle moves the choice, the focus stays on it, « Choix 2 sur 3 » said',
  );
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
  check(
    (await theirs.getByRole('radio').allTextContents()).join('|') === 'Tarot|Poker|Coinche',
    'apps: the poll goes out in the order chosen',
  );
  await shot(b.page, '40c-apps-poll-sent');
  // the page's discreet scrollbar: a thumb when the form is taller than the panel (8 choices), none of the browser's
  for (let i = 0; i < 6; i++) await pane.getByRole('button', { name: '+ Ajouter un choix' }).click();
  const area = pane.locator('.poll-composer-body');
  const overflow = await area.locator('.scroll-area-view').evaluate(e => e.scrollHeight > e.clientHeight + 1);
  check(
    overflow === ((await area.locator('.scroll-thumb').count()) === 1) &&
      (await area.locator('.scroll-area-view').evaluate(e => getComputedStyle(e).scrollbarWidth)) === 'none',
    `apps: the page scrolls under a thin thumb of its own, the browser's bar hidden (overflow: ${overflow})`,
  );
  await area.locator('.scroll-area-view').evaluate(e => e.scrollTo({ top: 99999 }));
  await shot(a.page, '40c-apps-poll-scrollbar');
  for (let i = 0; i < 6; i++) await pane.getByRole('button', { name: 'Retirer' }).last().click();
  await mine.getByRole('button', { name: 'Terminer le sondage' }).click();
  check(
    await until(async () => (await theirs.locator('.chat-poll-count').count()) === 1, 8000),
    'apps: its author ends it from the chat',
  );
}
