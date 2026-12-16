// A drawn page made a text page, and the Texte riche's tools at every panel size (openspec add-book-app, « Calque
// texte riche et modèle « page texte » », « Mode texte riche »): « Page 1 ▾ › Faire de cette page une page texte » on a
// page with a stroke opens its text at once, the stroke kept under the text; then in 780 × 620, 360 × 620, 780 × 420
// and 360 × 420 panels, the text's menus in view and scrolled to their end — « Plus d'outils » in a low one, its text
// size a setting that opens its own panel —, the size typed directly (a precise value, Enter) applied to the text.
import { check, shot, until } from '../lib.mjs';
import { drag, layerNames, tool } from '../draw/setup.mjs';
import { create, newBookWindow, openBook, pane, panel } from './setup.mjs';

const TITLE = 'Les menus du texte';
const saved = app => until(async () => (await app.locator('.mph-save').innerText()) === 'Enregistré', 15000);
const SIZES = [
  [780, 620],
  [360, 620],
  [780, 420],
  [360, 420],
];

/** Whether `el` is wholly inside the panel's frame, and its middle is itself (nothing over it). */
const reachable = el =>
  el.evaluate(e => {
    const r = e.getBoundingClientRect();
    const inside = r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;
    return inside && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  });

/** The page's text written (the rich box open), its words selected. */
async function writing(p, app) {
  const box = app.locator('.draw-rich-box .ProseMirror');
  if (!(await box.count())) {
    // the page's text covers its middle: a double click there writes in it
    if (await tool(app, 'Sélection').isVisible()) await tool(app, 'Sélection').click();
    const board = await app.locator('.draw-free').boundingBox();
    await p.page.mouse.dblclick(board.x + board.width / 2, board.y + board.height / 3);
  }
  await box.waitFor({ timeout: 10000 });
  await box.click();
  await p.page.keyboard.press('End');
  await p.page.keyboard.type(' La suite.');
  await p.page.keyboard.press('Control+a');
  return box;
}

async function textPage(L) {
  const p = await panel(L, { w: 780, h: 620 });
  await openBook(p.frame);
  const app = pane(p.frame);
  if (await app.locator('.mph-studio').count()) {
    await app.getByRole('button', { name: 'Retour' }).click();
    await app.locator('.mph-home').waitFor({ timeout: 10000 });
  }
  await create(p.frame, await newBookWindow(p.frame), TITLE);
  const board = await app.locator('.draw-free').boundingBox();
  const c = { x: board.x + board.width / 2, y: board.y + board.height / 2 };
  await tool(app, 'Pinceau').click();
  await drag(p, [
    { x: c.x - 60, y: c.y - 20 },
    { x: c.x, y: c.y + 20 },
  ]);
  await tool(app, 'Sélection').click();
  await app.locator('.mph-page-title').getByRole('button').click();
  await p.frame.getByRole('menuitem', { name: 'Faire de cette page une page texte' }).click();
  const box = app.locator('.draw-rich-box .ProseMirror');
  check(
    await until(async () => (await box.count()) === 1, 10000),
    'book text tools: « Faire de cette page une page texte » — its text written at once',
  );
  await box.click();
  await p.page.keyboard.type('Il était une fois.');
  await shot(p.page, '98-book-text-page-made');
  await app.getByRole('button', { name: 'Terminé' }).click();
  await until(async () => (await app.locator('.draw-rich-box').count()) === 0, 8000);
  if ((await app.locator('.draw-layer').count()) === 0)
    await app
      .getByRole('button', { name: /^Calques / })
      .first()
      .click();
  await until(async () => (await app.locator('.draw-layer').count()) === 2, 8000);
  const names = await layerNames(app);
  check(
    names.length === 2 && names[0].startsWith('Texte riche'),
    `book text tools: the stroke kept, under the page's text (${names.join(', ')})`,
  );
  await app.locator('.mph-page-title').getByRole('button').click();
  check(
    (await p.frame.getByRole('menuitem', { name: 'Faire de cette page une page texte' }).count()) === 0,
    'book text tools: a text page no longer offers it',
  );
  await p.page.keyboard.press('Escape');
  check(await saved(app), 'book text tools: the text page written');
  await p.page.close();
}

/** The text's tools in a `w` × `h` panel: its menus in reach and to their end; a size typed, applied. */
async function toolsAt(L, w, h, typed) {
  const p = await panel(L, { w, h });
  await openBook(p.frame);
  const app = pane(p.frame);
  await app.locator('.mph-studio .draw-editor').waitFor({ timeout: 20000 });
  const box = await writing(p, app);
  const bar = app.locator('.rt-box-tools');
  const more = bar.getByRole('button', { name: 'Plus d’outils' });
  const short = (await more.count()) > 0;
  const where = `${w} × ${h}`;
  if (short) {
    await more.click();
    const menu = bar.locator('.menu');
    const items = menu.locator('[role^="menuitem"]');
    const last = items.last();
    await last.scrollIntoViewIfNeeded();
    check(
      (await reachable(menu)) && (await reachable(last)),
      `book text tools: ${where} — « Plus d’outils » in view, scrolled to its last item`,
    );
    await menu.getByRole('menuitem', { name: /^Taille du texte/ }).click();
  } else await bar.getByRole('button', { name: 'Taille du texte' }).click();
  const size = p.frame.getByRole('spinbutton', { name: 'Taille du texte, en points' });
  const listEnd = bar.locator('.menu [role="menuitemradio"]').last();
  await listEnd.scrollIntoViewIfNeeded();
  check(
    (await reachable(size)) && (await reachable(listEnd)),
    `book text tools: ${where} — the size typed first, its list scrolled to its end, all in view`,
  );
  await shot(p.page, `98-book-text-size-${w}x${h}`);
  await size.fill(typed);
  await size.press('Enter');
  const want = typed.replace(',', '.');
  check(
    await until(async () => (await box.locator(`span[data-size="${want}"]`).count()) > 0, 4000),
    `book text tools: ${where} — ${typed} pt typed, Enter: the text in that size`,
  );
  check(await saved(app), `book text tools: ${where} — written`);
  await p.page.close();
}

export async function textTools(L) {
  await textPage(L);
  for (const [i, [w, h]] of SIZES.entries()) await toolsAt(L, w, h, `${18 + i},5`);
}
