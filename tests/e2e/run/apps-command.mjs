// The /apps command (openspec: add-personal-apps, « Commande /apps »): `/apps menu` opens the launcher as the Applis
// bubble does, `/apps sondage` opens the Sondage app directly; a « Bientôt » app is said, not opened. Run in the Chat,
// no app open, the launcher closed; leaves it so.
import { check, shot, until } from '../lib.mjs';
import { say } from './helpers.mjs';

export async function appsCommand({ a }) {
  const f = a.frame;
  const launcher = f.locator('.launcher');
  await say(f, '/apps menu');
  check(
    await until(async () => (await launcher.count()) === 1),
    '/apps menu: the launcher opens, as the Applis bubble does',
  );
  check(
    (await f
      .locator('.app-rail')
      .getByRole('button', { name: 'Applications', exact: true })
      .getAttribute('aria-expanded')) === 'true',
    '/apps menu: the Applis bubble is the one on',
  );
  await f.locator('body').press('Escape');
  check(await until(async () => (await launcher.count()) === 0), '/apps menu: Escape closes it');

  await say(f, '/apps mon-esn');
  check(
    await until(async () =>
      /Mon ESN arrive bientôt/.test(
        await f
          .locator('.chat-note')
          .allTextContents()
          .then(t => t.join(' ')),
      ),
    ),
    '/apps mon-esn: « Bientôt », said and nothing opened',
  );
  check((await f.locator('.app-open .app-bubble').count()) === 0, '/apps mon-esn: no app opened');

  await say(f, '/apps sondage');
  check(
    await until(async () => (await f.locator('.app-pane[data-app="poll"]:not([hidden])').count()) === 1, 8000),
    '/apps sondage: the Sondage opens on the stage',
  );
  check(
    (await f.locator('.app-open .app-bubble:not(.is-leaving)').evaluateAll(els => els.map(e => e.dataset.flip))).join(
      ' ',
    ) === 'poll',
    '/apps sondage: its bubble joins the open apps',
  );
  await shot(a.page, '40a-apps-command');
  await f.locator('.app-rail').getByRole('button', { name: 'Fermer Sondage', exact: true }).click();
  await f.locator('.modal.apps-confirm').getByRole('button', { name: 'Fermer', exact: true }).click();
  check(
    await until(async () => (await f.locator('.app-open .app-bubble').count()) === 0),
    '/apps: the Sondage closed again',
  );
}
