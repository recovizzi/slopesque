// The empty state, then Léa writing and publishing a proposition that mentions Hugo: « Publier » greyed with its reason,
// the toast, the card live at Hugo's, the red dot on the app's bubble while he is in the room, the chat line and its
// mention, the click on it that reads the proposition.
import { check, shot, until } from '../lib.mjs';
import { toRoom } from '../apps.mjs';
import { card, closeReader, openApp, pane, publish, text, write } from './setup.mjs';

export const P1 = 'Des tapis de table au choix';
const P1_BODY = 'Le feutre vert, c’est bien, mais on pourrait choisir le tapis comme les dos de cartes.';

export async function emptyState({ h }) {
  await openApp(h.frame);
  const csv = pane(h.frame).getByRole('button', { name: /CSV/ });
  check((await csv.getAttribute('aria-disabled')) === 'true', 'proposals: no proposition, « CSV » is greyed');
  check((await csv.getAttribute('data-tip')) === 'Rien à télécharger pour l’instant.', 'proposals: « CSV » says why');
  check(
    (await text(pane(h.frame))).includes('Aucune proposition dans ce salon pour l’instant.'),
    'proposals: the empty state speaks',
  );
  await shot(h.page, 'proposals-empty');
  await toRoom(h.frame); // the app stays open on the rail, not shown: it will get the dot
}

export async function publishing({ h, g }) {
  await openApp(g.frame);
  await pane(g.frame).getByRole('button', { name: 'Nouvelle proposition' }).first().click();
  const publishBtn = pane(g.frame).getByRole('button', { name: 'Publier', exact: true });
  check((await publishBtn.getAttribute('aria-disabled')) === 'true', 'proposals: « Publier » greyed without a title');
  check(
    (await publishBtn.getAttribute('data-tip')) === 'Donne un titre à ta proposition.',
    'proposals: « Publier » says « Donne un titre à ta proposition. »',
  );
  check(
    (await publishBtn.evaluate(el => getComputedStyle(el).flexGrow)) === '0',
    'proposals: « Publier » keeps its own width (flex-grow 0)',
  );
  await pane(g.frame).locator('.proposal-top-title').waitFor();
  await write(g.frame, P1, P1_BODY, 'Hugo');
  check(
    (await publishBtn.getAttribute('aria-disabled')) !== 'true',
    'proposals: a title and a text, « Publier » is on',
  );
  await shot(g.page, 'proposals-write');
  await publish(g.frame);
  check(
    await until(
      async () =>
        (await g.frame
          .locator('.toast-text', { hasText: 'Proposition publiée. Modifiable ou supprimable pendant 15 minutes.' })
          .count()) > 0,
    ),
    'proposals: the toast « Proposition publiée. Modifiable ou supprimable pendant 15 minutes. »',
  );
  const mine = card(g.frame, P1);
  check(await until(async () => (await mine.count()) === 1), 'proposals: Léa sees her card');
  check((await mine.getAttribute('class')).includes('is-mine'), 'proposals: her card is « mine »');
  check(/encore \d+ min/.test(await text(mine.locator('.proposal-left'))), 'proposals: « encore N min » on her card');
  check((await mine.getByRole('button', { name: 'Modifier' }).count()) === 1, 'proposals: « Modifier » on her card');
  check((await mine.getByRole('button', { name: 'Supprimer' }).count()) === 1, 'proposals: « Supprimer » on her card');

  // Hugo is in the room, the app open but not shown: its bubble gets the red dot
  const dot = h.frame.locator('.app-rail .app-dot');
  check(await until(async () => (await dot.count()) === 1), 'proposals: the red dot on Hugo’s bubble');
  const line = h.frame.locator('li.msg.sys .msg-proposal').last();
  check(await until(async () => (await line.count()) === 1), 'proposals: the line arrives in Hugo’s chat');
  check(
    (await text(line))
      .replace(/\s+/g, ' ')
      .includes(`Léa a publié une proposition : « ${P1} » dans laquelle vous êtes cité @Hugo`),
    `proposals: the line reads « … dans laquelle vous êtes cité @Hugo » (${await text(line)})`,
  );
  check((await line.locator('.msg-mention.is-me').count()) === 1, 'proposals: Hugo’s mention is marked for him');
  const lea = g.frame.locator('li.msg.sys .msg-proposal').last();
  check(await until(async () => (await lea.count()) === 1), 'proposals: the line is in Léa’s chat too');
  check((await lea.locator('.msg-mention.is-me').count()) === 0, 'proposals: not marked « me » for Léa');
  await shot(h.page, 'proposals-chat-line');

  // a click on the line reads the proposition
  await line.click();
  const reader = h.frame.locator('.reader');
  await reader.waitFor();
  check(
    (await h.frame.getByRole('dialog', { name: `Proposition de Léa : ${P1}` }).count()) > 0,
    'proposals: the line opens the reader on the proposition',
  );
  check(await until(async () => (await dot.count()) === 0), 'proposals: the dot goes once the app is shown');
  await shot(h.page, 'proposals-reader');
  await closeReader(h);
  check(
    await until(async () => (await card(h.frame, P1).count()) === 1),
    'proposals: the card is in Hugo’s list, live',
  );
  check(
    (await card(h.frame, P1).getByRole('button', { name: 'Modifier' }).count()) === 0,
    'proposals: no « Modifier » for Hugo',
  );
}
