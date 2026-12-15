// The welcome animation (F-001 to F-004, TS-ACC-01/03/04): over the home already there, gone within 2.5 s; not again
// when the app is opened again in the same panel; again in a new panel, ended by a click; never once « Animation
// d'accueil » is off; a short fade without the engine when motion is reduced; its picture in a dark panel. Each panel closes the app before it goes, so that the next one does
// not open it by itself (its welcome would be over before the test looks).
import { check, holds, shot, until } from '../lib.mjs';
import { openBook, pane, panel, welcome } from './setup.mjs';

/** Ma Petite Histoire closed from the rail (asked first): a new panel opens without it, so its welcome plays when
 *  the test opens it, not when the panel does. */
async function closeBook(f) {
  await f.locator('.app-rail').getByRole('button', { name: 'Fermer Ma Petite Histoire' }).click({ force: true });
  await f.locator('.modal.apps-confirm').getByRole('button', { name: 'Fermer', exact: true }).click();
  await until(async () => (await f.locator('.app-open .app-bubble[data-flip="book"]').count()) === 0);
}

export async function welcomeOnce(L) {
  // the app left open by the steps before: closed, in a panel of its own
  const o = await panel(L, { w: 780, h: 620 });
  const close = o.frame.locator('.app-rail').getByRole('button', { name: 'Fermer Ma Petite Histoire' });
  if (await until(async () => (await close.count()) > 0, 3000)) await closeBook(o.frame);
  await o.page.close();

  const p = await panel(L, { w: 780, h: 620 });
  const f = p.frame;
  const t0 = Date.now();
  await openBook(f, { welcome: 'keep' });
  const over = (await welcome(f).count()) === 1 && (await pane(f).locator('.mph-home').count()) === 1;
  check(over, 'book: the welcome animation plays over the home, already mounted under it (TS-ACC-01)');
  // the engine late, the welcome gives up at 0.6 s (its fade then); played, it lasts until 2.1 s
  check(
    await holds(async () => (await f.locator('.mph-welcome:not([data-leaving])').count()) === 1, 900),
    'book: on a first load the welcome plays the engine (its chunk warmed while the home loads), not a mere fade',
  );
  await shot(p.page, '93-book-welcome-780-light');
  const gone = await until(async () => (await welcome(f).count()) === 0, 6000);
  check(
    gone,
    `book: the welcome animation fades into the home (${((Date.now() - t0) / 1000).toFixed(1)} s, the launch included)`,
  );
  await closeBook(f);
  await openBook(f, { welcome: 'keep' });
  check(
    await holds(async () => (await welcome(f).count()) === 0, 1500),
    'book: opened again in the same panel, no animation (TS-ACC-04)',
  );
  await closeBook(f);
  await p.page.close();

  const q = await panel(L, { w: 780, h: 620, colors: 'dark' });
  await openBook(q.frame, { welcome: 'keep' });
  // seen and clicked at once, in the page (it lasts 2.5 s: a round trip per step could miss it)
  const playing = await q.frame.evaluate(() => {
    const w = document.querySelector('.app-pane[data-app="book"] .mph-welcome');
    if (w instanceof HTMLElement) w.click();
    return w !== null;
  });
  check(playing, 'book: a new panel — the animation again (TS-ACC-04)');
  check(
    await until(async () => (await welcome(q.frame).count()) === 0, 1500),
    'book: a click ends it at once (TS-ACC-03)',
  );
  await pane(q.frame).getByRole('button', { name: 'Paramètres' }).click();
  const win = q.frame.getByRole('dialog', { name: 'Paramètres' });
  await win.getByRole('tab', { name: 'Général' }).click();
  await win.getByRole('switch', { name: 'Animation d’accueil' }).click();
  await win.getByRole('button', { name: 'Fermer', exact: true }).click();
  await closeBook(q.frame);
  await q.page.close();

  const r = await panel(L, { w: 780, h: 620 });
  await openBook(r.frame, { welcome: 'keep' });
  check(
    await holds(async () => (await welcome(r.frame).count()) === 0, 1500),
    'book: « Animation d’accueil » off — never (TS-ACC-04)',
  );
  await r.frame.evaluate(() => {
    for (const k of Object.keys(localStorage)) if (k.startsWith('slp-book-settings:')) localStorage.removeItem(k);
  });
  await closeBook(r.frame);
  await r.page.close();

  // « réduire les animations »: a short fade, without the engine
  const m = await panel(L, { w: 780, h: 620 });
  await m.page.emulateMedia({ reducedMotion: 'reduce' });
  // 0.3 s in all: seen as it comes, in the page
  await m.frame.evaluate(() => {
    const seen = (window.__welcomes = []);
    new MutationObserver(() => {
      const w = document.querySelector('.mph-welcome');
      if (w && !seen.includes(w)) seen.push(w);
    }).observe(document.body, { subtree: true, childList: true });
  });
  await openBook(m.frame, { welcome: 'keep' });
  const faded = await m.frame.evaluate(
    () => window.__welcomes.length === 1 && window.__welcomes[0].hasAttribute('data-reduced'),
  );
  check(
    faded && (await until(async () => (await welcome(m.frame).count()) === 0, 1000)),
    'book: « réduire les animations » — the welcome a short fade, no engine (TS-ACC-03)',
  );
  await closeBook(m.frame);
  await m.page.close();

  // its picture, the engine's module now in the browser's cache: the book drawn before the welcome gives up on it
  const d = await panel(L, { w: 780, h: 620, colors: 'dark' });
  await openBook(d.frame, { welcome: 'keep' });
  await until(async () => (await d.frame.locator('.mph-welcome:not([data-leaving])').count()) === 0, 900);
  await shot(d.page, '93-book-welcome-780-dark');
  await d.page.close();
}
