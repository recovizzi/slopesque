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

/** The welcomes seen in the panel, as they come and go (in the page: a round trip could miss a short one): marked
 *  reduced or not, whether the engine started in it (`data-engine`), how long each played before its fade. */
const watchWelcome = frame =>
  frame.evaluate(() => {
    const seen = (window.__welcomes = []);
    let el = null;
    new MutationObserver(() => {
      const w = document.querySelector('.mph-welcome');
      if (w && w !== el) {
        el = w;
        seen.push({ at: performance.now(), reduced: w.hasAttribute('data-reduced'), engine: false, played: null });
      }
      const last = seen.at(-1);
      if (w?.hasAttribute('data-engine') && last.played === null) last.engine = true;
      if (w?.hasAttribute('data-leaving') && last.played === null)
        last.played = Math.round(performance.now() - last.at);
    }).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-leaving', 'data-engine'],
    });
  });

export async function welcomeOnce(L) {
  // the app left open by the steps before: closed, in a panel of its own
  const o = await panel(L, { w: 780, h: 620 });
  const close = o.frame.locator('.app-rail').getByRole('button', { name: 'Fermer Ma Petite Histoire' });
  if (await until(async () => (await close.count()) > 0, 3000)) await closeBook(o.frame);
  await o.page.close();

  const p = await panel(L, { w: 780, h: 620 });
  const f = p.frame;
  await watchWelcome(f);
  const t0 = Date.now();
  await openBook(f, { welcome: 'keep' });
  const over = (await welcome(f).count()) === 1 && (await pane(f).locator('.mph-home').count()) === 1;
  check(over, 'book: the welcome animation plays over the home, already mounted under it (TS-ACC-01)');
  await shot(p.page, '93-book-welcome-780-light');
  const gone = await until(async () => (await welcome(f).count()) === 0, 6000);
  // the engine waited for 2 s at most (then a fade); started, the animation lasts 2.1 s from then: seen in the page
  const first = await f.evaluate(() => window.__welcomes[0] ?? null);
  check(
    first?.engine === true && first.played > 1000,
    `book: on a first load the welcome plays the engine (its chunk warmed while the home loads, waited for 2 s at most), not a mere fade (${JSON.stringify(first)})`,
  );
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
  await watchWelcome(m.frame); // 0.3 s in all: seen as it comes, in the page
  await openBook(m.frame, { welcome: 'keep' });
  const faded = await m.frame.evaluate(() => window.__welcomes.length === 1 && window.__welcomes[0].reduced);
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
