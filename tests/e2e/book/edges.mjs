// The studio's holes (openspec add-book-app; TESTS.md « La chasse aux trous des interfaces »): the panel sizes the other
// steps leave out (1 000 × 620, 780 × 420) with nothing wider than the panel; a title of 120 characters without a space
// and one that looks like markup, at 360 px, shown as text and kept in the bar; Échap closes the properties' drawer
// before anything else; the same book in two panels — the second read only, saying why.
import { check, shot, until } from '../lib.mjs';
import { overflows } from '../page.mjs';
import { BOOKS } from './home.mjs';
import { back, openBook, pane, panel } from './setup.mjs';

const fits = async (f, what) => {
  const out = await overflows(f, '.app-pane[data-app="book"]');
  check(
    out.length === 0,
    `book edges: ${what} — nothing wider than the panel${out.length ? ` (${out.join(', ')})` : ''}`,
  );
};

/** The book `title` open in the studio, from the home. */
async function openTitled(f, title) {
  const app = pane(f);
  const card = app.locator('.mph-book-open', { hasText: title });
  if (await card.count()) await card.click();
  await app.locator('.mph-studio .mph-editor-pane').waitFor({ timeout: 20000 });
  await app.locator('.mph-studio .draw-editor, .mph-studio .mph-page-still').first().waitFor({ timeout: 20000 });
  return app;
}

/** The book's title changed in the bar. */
async function retitle(app, title) {
  await app.getByTitle('Renommer le livre').click();
  const field = app.getByRole('textbox', { name: 'Titre du livre' });
  await field.fill(title);
  await field.press('Enter');
}

export async function edges(L) {
  for (const { w, h } of [
    { w: 1000, h: 620 },
    { w: 780, h: 420 },
  ]) {
    const p = await panel(L, { w, h });
    await openBook(p.frame);
    await openTitled(p.frame, BOOKS[1]);
    await p.page.mouse.move(5, 5);
    await fits(p.frame, `the studio at ${w} × ${h}`);
    await shot(p.page, `94-book-edges-${w}x${h}`);
    await back(p.frame, BOOKS[1]);
    await p.page.close();
  }

  // extreme titles at 360 px
  const n = await panel(L, { w: 360, h: 640 });
  await openBook(n.frame);
  const app = await openTitled(n.frame, BOOKS[1]);
  const LONG = 'Supercalifragilistique'.repeat(6).slice(0, 120);
  await retitle(app, LONG);
  await fits(n.frame, 'a title of 120 characters without a space, at 360 px');
  const MARKUP = '<script>alert(1)</script> Voyage';
  await retitle(app, MARKUP);
  check(
    (await until(async () => (await app.locator('.mph-studio-title').innerText()) === MARKUP)) &&
      (await app.locator('.mph-studio-title script').count()) === 0,
    'book edges: a title that looks like markup — shown as text',
  );
  await shot(n.page, '94-book-edges-title-360');
  await retitle(app, BOOKS[1]);
  await until(async () => (await app.locator('.mph-studio-title').innerText()) === BOOKS[1]);

  // Échap: the drawer first
  await app.getByRole('button', { name: 'Propriétés' }).click();
  const drawer = app.locator('.mph-props.is-drawer.is-open');
  await drawer.waitFor({ timeout: 5000 });
  await n.page.keyboard.press('Escape');
  check(
    (await until(async () => (await drawer.count()) === 0)) && (await app.locator('.mph-studio').count()) === 1,
    'book edges: Échap — the properties’ drawer closes, the studio stays',
  );

  // the same book in a second panel: read only, said so
  const second = await panel(L, { w: 780, h: 620 });
  await openBook(second.frame);
  const other = await openTitled(second.frame, BOOKS[1]);
  check(
    (await until(async () => (await other.getByText('Lecture seule').count()) === 1, 10000)) &&
      (await other.getByText(/Ce livre est ouvert ailleurs/).count()) === 1,
    'book edges: the same book in a second panel — read only, « Ce livre est ouvert ailleurs »',
  );
  await shot(second.page, '94-book-edges-read-only');
  await second.page.close();
  check(await back(n.frame, BOOKS[1]), 'book edges: « Retour » — the home');
  await n.page.close();
}
