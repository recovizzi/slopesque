// A narrow panel offline (openspec: refactor-architecture, ui-library « Aucun débordement horizontal à 360 px »): a
// second panel of A's opened at 360 px (a panel keeps its narrowed width when the page grows back: opened so at once),
// the server stopped: « Reconnexion… » in the header, the page no wider than the panel, the key, the avatar and the
// close button inside it; the settings drawer opened, nothing scrolls sideways. Light and dark. Run after webDown()
// (the Chat activity, nothing to lose on a restart).
import { check, shot, startServer, stopServer, until } from '../lib.mjs';
import { inside, overflows, scheme } from './helpers.mjs';

export async function narrowOffline({ A, a, b }) {
  const narrow = await A.open({ w: 360, h: 620 });
  const { frame } = narrow,
    bar = frame.locator('.bar'),
    close = bar.getByRole('button', { name: 'Fermer', exact: true });
  check(
    await until(async () => (await frame.evaluate(() => innerWidth)) === 360, 15000),
    'narrow: a second panel, 360 px',
  );
  await frame.locator('.chat-stage .chat').waitFor({ timeout: 15000 });
  check(
    (await overflows(frame)).length === 0 && (await inside(close)),
    'narrow, online: nothing wider than the panel, the close button inside it',
  );

  await stopServer();
  check(
    await until(async () => (await bar.getByText('Reconnexion…').count()) === 1, 8000),
    'narrow, server down: « Reconnexion… » in the header',
  );
  const wide = await overflows(frame);
  check(wide.length === 0, `narrow, offline: the page no wider than the panel (${wide.join(', ') || 'nothing'})`);
  check(
    (await frame.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)) &&
      (await inside(close)) &&
      (await inside(bar.locator('.avatar'))) &&
      (await inside(bar.locator('.key-badge'))) &&
      (await inside(bar.locator('.conn-state'))),
    'narrow, offline: the badge, the key, the avatar and the close button inside the panel',
  );
  await shot(narrow.page, '15b-offline-360');
  check(await scheme(narrow, 'dark'), 'narrow, offline: the dark theme');
  await shot(narrow.page, '15b-offline-360-dark');

  // the settings drawer: the page doesn't scroll sideways (it scrolled 110 px when the header widened it)
  await bar.locator('.avatar').click();
  await until(async () => (await frame.locator('body.right-open').count()) === 1);
  check(
    await until(
      async () =>
        (await overflows(frame, '.drawer-right')).length === 0 &&
        (await frame.evaluate(() => document.scrollingElement.scrollLeft)) === 0,
    ),
    'narrow, offline: the settings drawer open, nothing scrolls sideways',
  );
  await shot(narrow.page, '15c-offline-settings-360-dark');
  await scheme(narrow, 'light');
  await shot(narrow.page, '15c-offline-settings-360');

  await startServer();
  check(
    await until(async () => (await bar.getByText('Reconnexion…').count()) === 0, 15000),
    'narrow: the server back, reconnected',
  );
  await narrow.page.close();
  await a.page.bringToFront();
  // both usual panels back before the next step writes (B's message sent while reconnecting would be lost)
  check(
    await until(
      async () =>
        (await a.frame.getByText('Reconnexion…').count()) === 0 &&
        (await b.frame.getByText('Reconnexion…').count()) === 0,
      20000,
    ),
    "narrow: the usual panels reconnected too (A's, B's)",
  );
}
