// The welcome animation (F-001 to F-004): over the home already there, gone within 2.5 s; not again when the app is
// opened again in the same panel; again in a new panel, ended by a click; never once « Animation d'accueil » is off; a
// short fade without the engine when motion is reduced; its picture in a dark panel. Each panel closes the app before
// it goes, so that the next one does not open it by itself (its welcome would be over before the test looks). What
// the welcome did is recorded in the page as it happens (`watchWelcome`) and read afterwards: it lasts 2.5 s, which a
// round trip to the page, or a pause of the machine, could miss.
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
 *  reduced or not, whether the engine started in it (`data-engine`), how long each played before its fade, whether
 *  the home was under it while it played, and when (the page's clock) it was clicked (`click`: as soon as it is
 *  seen), began to leave and was gone. */
const watchWelcome = (frame, { click = false } = {}) =>
  frame.evaluate(clickIt => {
    const seen = (window.__welcomes = []);
    let el = null;
    const home = () => !!document.querySelector('.app-pane[data-app="book"] .mph-home');
    const look = () => {
      const w = document.querySelector('.mph-welcome');
      const now = performance.now();
      if (w && w !== el) {
        el = w;
        seen.push({ at: now, reduced: w.hasAttribute('data-reduced'), engine: false, played: null, home: false });
        if (clickIt && w instanceof HTMLElement) {
          seen.at(-1).clicked = now;
          w.click();
        }
      }
      const last = seen.at(-1);
      if (!last) return;
      if (w && home()) last.home = true;
      if (w?.hasAttribute('data-engine') && last.played === null) last.engine = true;
      if (w?.hasAttribute('data-leaving') && last.played === null) {
        last.played = Math.round(now - last.at);
        last.leaving = now;
      }
      if (!w && el && last.gone === undefined) last.gone = now;
    };
    new MutationObserver(look).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-leaving', 'data-engine'],
    });
    look();
  }, click);

/** The record of the last welcome seen in the panel. */
const lastWelcome = frame => frame.evaluate(() => window.__welcomes.at(-1) ?? null);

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
  await shot(p.page, '93-book-welcome-780-light');
  const gone = await until(async () => (await welcome(f).count()) === 0, 6000);
  // the engine waited for 2 s at most (then a fade); started, the animation lasts 2.1 s from then: seen in the page
  const first = await f.evaluate(() => window.__welcomes[0] ?? null);
  check(
    first?.home === true,
    `book: the welcome animation plays over the home, already mounted under it (${JSON.stringify(first)})`,
  );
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
    'book: opened again in the same panel, no animation',
  );
  await closeBook(f);
  await p.page.close();

  const q = await panel(L, { w: 780, h: 620, colors: 'dark' });
  // clicked as soon as it shows, in the page (it lasts 2.5 s: a round trip per step could miss it)
  await watchWelcome(q.frame, { click: true });
  await openBook(q.frame, { welcome: 'keep' });
  await until(async () => (await welcome(q.frame).count()) === 0, 5000);
  const ended = await lastWelcome(q.frame);
  check(ended !== null, `book: a new panel — the animation again (${JSON.stringify(ended)})`);
  // its fade begins on the click (the page's clock), then it is gone
  check(
    ended?.leaving - ended?.clicked < 300 && ended?.gone > ended?.leaving,
    `book: a click ends it at once (${JSON.stringify(ended)})`,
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
    'book: « Animation d’accueil » off — never',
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
    'book: « réduire les animations » — the welcome a short fade, no engine',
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
