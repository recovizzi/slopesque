// The Impression tab and the alerts checked (openspec add-book-app, « Vérifier une page et l'onglet Impression »,
// « Alertes contrôlées »; spec F-097d, F-097e; R3-06, R3-07): in a book of her own, Léa gives a page a background too
// small for the print; the Page tab says « Impression : 1 alerte à vérifier »; the page's menu offers « Vérifier »,
// which opens the properties on « Impression », « Cette page »; « Tout le livre » lists the page under its name;
// « Contrôler » makes the alert « Contrôlé », still listed, the page's dot, the Page tab's line and « Vérifier » gone;
// the panel closed and opened again, still « Contrôlé »; given back, the dot and « Vérifier » return. Light and dark,
// 780 and 360 px (the shots `R3-06-*`, `R3-07-*`).
import { check, shot, until } from '../lib.mjs';
import { png } from '../page.mjs';
import { propsTab, saved } from './binding.mjs';
import { create, newBookWindow, openBook, pane, panel } from './setup.mjs';

export const SKY = 'Le ciel trop petit';

const props = app => app.locator('.mph-props.is-open, .mph-props.is-column').first();
const current = app => app.locator('.mph-thumb.is-current');
/** The page's menu, from the « Page 1 ▾ » over the editor (the properties' drawer closed first). */
const pageMenu = async (p, app) => {
  const drawer = app.locator('.mph-props.is-open');
  if (await drawer.count()) await drawer.getByRole('button', { name: 'Fermer' }).first().click();
  await app.locator('.draw-title.is-menu').getByRole('button').click();
  return p.frame.getByRole('menu').last();
};
/** A shot once the properties' drawer has finished sliding in (every animation that ends, ended). */
async function still(p, name) {
  await p.frame.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(a => a.effect?.getTiming().iterations !== Infinity)
        .map(a => a.finished.catch(() => {})),
    ),
  );
  await shot(p.page, name);
}
const alertOf = app => props(app).locator('.mph-print-alert', { hasText: '« Fond »' });

async function studio(L, size, made) {
  const p = await panel(L, size);
  const app = pane(p.frame);
  await openBook(p.frame);
  if (!made) await create(p.frame, await newBookWindow(p.frame), SKY, 'Carré');
  else if (!(await app.locator('.mph-studio').count())) await app.locator('.mph-book-open', { hasText: SKY }).click();
  await app.locator('.mph-studio .draw-editor').waitFor({ timeout: 20000 });
  await p.page.mouse.move(5, 5);
  return { ...p, app };
}

/** « Vérifier » from the page's menu: the Impression tab on « Cette page », the background's alert listed. */
async function verify(p, app, what) {
  const menu = await pageMenu(p, app);
  await menu.getByRole('menuitem', { name: 'Vérifier' }).click();
  const tab = app.getByRole('tab', { name: 'Impression' });
  const here = props(app).getByRole('button', { name: 'Cette page' });
  check(
    (await until(async () => (await alertOf(app).count()) === 1, 10000)) &&
      (await tab.getAttribute('aria-selected')) === 'true' &&
      (await here.getAttribute('aria-pressed')) === 'true',
    `book Impression tab (${what}): « Vérifier » opens the properties on « Impression », « Cette page », the alert listed`,
  );
}

/** « Tout le livre »: the page under its name, once the pages are read. */
async function wholeBook(p, app, what, name) {
  await props(app).getByRole('button', { name: 'Tout le livre' }).click();
  const section = props(app).getByRole('region', { name: 'Page 1' });
  check(
    (await until(async () => (await section.locator('.mph-print-alert').count()) === 1, 10000)) &&
      (await props(app).getByText('Vérification des pages…').count()) === 0,
    `book Impression tab (${what}): « Tout le livre » lists the page with its alert under its name`,
  );
  await still(p, name);
  await props(app).getByRole('button', { name: 'Cette page' }).click();
}

export async function printTab(L) {
  // 780, light: the alert made, checked, the dot gone
  let p = await studio(L, { w: 780, h: 620 }, false);
  let { app } = p;
  await app.getByRole('button', { name: 'Propriétés' }).click();
  await props(app).waitFor();
  const [chooser] = await Promise.all([
    p.page.waitForEvent('filechooser'),
    props(app).getByRole('button', { name: 'Image de fond' }).click(),
  ]);
  await chooser.setFiles({ name: 'ciel.png', mimeType: 'image/png', buffer: await png(p.frame, 800, 600, '#457b9d') });
  const line = props(app).getByRole('button', { name: 'Impression : 1 alerte à vérifier' });
  check(
    (await until(async () => (await line.count()) === 1, 10000)) &&
      (await until(async () => /alerte/.test((await current(app).getAttribute('aria-label')) ?? ''), 10000)),
    'book Impression tab (780 px): a background too small — the Page tab’s line, the page’s dot',
  );
  await still(p, 'R3-06-page-line-light-780');
  await verify(p, app, '780 px, light');
  await still(p, 'R3-06-verify-light-780');
  await wholeBook(p, app, '780 px, light', 'R3-06-book-light-780');
  await alertOf(app).getByRole('button', { name: 'Contrôler' }).click();
  const done = alertOf(app).getByRole('button', { name: 'Contrôlé' });
  check(
    (await until(async () => (await done.count()) === 1, 8000)) &&
      (await done.getAttribute('aria-pressed')) === 'true' &&
      (await until(async () => !/alerte/.test((await current(app).getAttribute('aria-label')) ?? ''), 8000)),
    'book Impression tab (780 px): « Contrôler » — « Contrôlé », the alert still listed, the page’s dot gone',
  );
  await still(p, 'R3-07-checked-light-780');
  await app.getByRole('tab', { name: 'Page' }).click();
  await props(app).getByRole('button', { name: 'Image de fond' }).waitFor();
  const lineGone =
    (await props(app)
      .getByRole('button', { name: /^Impression :/ })
      .count()) === 0;
  const menu = await pageMenu(p, app);
  check(
    lineGone &&
      (await menu.getByRole('menuitem', { name: 'Ouvrir' }).count()) === 1 &&
      (await menu.getByRole('menuitem', { name: 'Vérifier' }).count()) === 0,
    'book Impression tab (780 px): once checked, no line in the Page tab, no « Vérifier » in the page’s menu',
  );
  await p.page.keyboard.press('Escape');
  check(await saved(app), 'book Impression tab (780 px): the mark written — « Enregistré »');
  await p.page.close();

  // the panel opened again, dark: still « Contrôlé »; given back at 360 px, the dot and « Vérifier » return
  for (const [w, colors] of [
    [780, 'dark'],
    [360, 'dark'],
    [360, 'light'],
  ]) {
    p = await studio(L, { w, h: w === 780 ? 620 : 640, colors }, true);
    app = p.app;
    const what = `${w} px, ${colors}`;
    if (w === 360 && colors === 'dark') {
      await propsTab(app, 'Impression');
      const kept = alertOf(app).getByRole('button', { name: 'Contrôlé' });
      check(
        await until(async () => (await kept.count()) === 1, 10000),
        `book Impression tab (${what}): the panel opened again — the alert still « Contrôlé »`,
      );
      await still(p, `R3-07-checked-${colors}-${w}`);
      await kept.click();
      check(
        await until(async () => (await alertOf(app).getByRole('button', { name: 'Contrôler' }).count()) === 1, 8000),
        `book Impression tab (${what}): « Contrôlé » clicked — « Contrôler » again`,
      );
      await still(p, `R3-07-unchecked-${colors}-${w}`);
      await props(app).getByRole('button', { name: 'Fermer' }).first().click();
      check(await saved(app), `book Impression tab (${what}): given back, written`);
    }
    if (w === 780) {
      await propsTab(app, 'Impression');
      const kept = alertOf(app).getByRole('button', { name: 'Contrôlé' });
      check(
        await until(async () => (await kept.count()) === 1, 10000),
        `book Impression tab (${what}): the panel opened again — the alert still « Contrôlé »`,
      );
      await still(p, `R3-07-checked-${colors}-${w}`);
      await wholeBook(p, app, what, `R3-06-book-${colors}-${w}`);
    } else {
      await verify(p, app, what);
      await still(p, `R3-06-verify-${colors}-${w}`);
      await wholeBook(p, app, what, `R3-06-book-${colors}-${w}`);
    }
    await p.page.close();
  }
}
