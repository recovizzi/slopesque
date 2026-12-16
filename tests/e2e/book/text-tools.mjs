// A drawn page made a text page, and the Texte riche's tools at every panel size (openspec add-book-app, « Calque
// texte riche et modèle « page texte » », « Mode texte riche »): « Page 1 ▾ › Faire de cette page une page texte » on a
// page with a stroke opens its text at once, the stroke kept over the text, and the text under it reached by its row of
// « Calques » and « Écrire »; then in 780 × 620, 360 × 620, 780 × 420
// and 360 × 420 panels, the text's menus in view and scrolled to their end — « Plus d'outils » in a low one, its text
// size a setting that opens its own panel —, the size typed directly (a precise value, Enter) applied to the text; at
// each size, in light and dark, every control of the level (the history, the theme, « Aide », the trail, the text's
// tools in one column or two, the zoom) in reach over the text, as it opens and zoomed in until the text covers the
// whole editor, and « ✓ Terminé » ends the writing.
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

/** The editor's controls that something else covers (the text's box, another control) or that the panel cuts: names. */
const covered = app =>
  app.evaluate(root => {
    const out = [];
    for (const el of root.querySelectorAll('.draw-editor :is(button, [role="spinbutton"])')) {
      const r = el.getBoundingClientRect();
      // the colour pair is stacked by design: the second colour half under the first
      const skip = el.closest('.draw-rich-box') || el.getAttribute('aria-label') === 'Couleur secondaire';
      if (skip || r.width === 0 || r.height === 0) continue;
      // its middle and the points a quarter in from its sides (inside even a round button)
      const at = [0.5, 0.25, 0.75].flatMap(fx => [0.5, 0.25, 0.75].map(fy => [fx, fy]));
      const own = ([fx, fy]) => {
        const x = r.left + r.width * fx,
          y = r.top + r.height * fy;
        const hit = x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight && document.elementFromPoint(x, y);
        return !!hit && el.contains(hit);
      };
      if (!at.every(own)) out.push(el.getAttribute('aria-label') || el.textContent.trim());
    }
    return out;
  });

/** Every control of the level in reach, as the text opens and zoomed in until it covers the editor; « Terminé »
 *  clicked (Playwright's click fails on a button something else covers), the writing ended. */
async function done(p, app, w, h, colors) {
  const where = `${w} × ${h} ${colors}`;
  await shot(p.page, `98-book-text-open-${w}x${h}-${colors}`);
  const open = await covered(app);
  check(open.length === 0, `book text tools: ${where} — the level's controls in reach (${open.join(', ') || 'all'})`);
  const fills = () =>
    app.evaluate(root => {
      const b = root.querySelector('.draw-rich-box').getBoundingClientRect();
      const e = root.querySelector('.draw-editor').getBoundingClientRect();
      return b.left <= e.left && b.top <= e.top && b.right >= e.right && b.bottom >= e.bottom;
    });
  const zoomIn = app.getByRole('button', { name: /^Zoomer/ });
  for (let i = 0; i < 30 && !(await fills()); i++) await zoomIn.click();
  const zoomed = await covered(app);
  check(
    (await fills()) && zoomed.length === 0,
    `book text tools: ${where} — zoomed in, the text over the whole editor, its controls still over it (${zoomed.join(', ') || 'all'})`,
  );
  await shot(p.page, `98-book-text-zoomed-${w}x${h}-${colors}`);
  await app.getByRole('button', { name: 'Terminé' }).click({ timeout: 5000 });
  check(
    await until(async () => (await app.locator('.draw-rich-box').count()) === 0, 8000),
    `book text tools: ${where} — « ✓ Terminé » ends the writing`,
  );
}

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
  await box.focus(); // its first line may be under the trail, which stays over it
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
    names.length === 2 && names[1].startsWith('Texte riche'),
    `book text tools: the stroke kept, over the page's text (${names.join(', ')})`,
  );
  // the text under the drawing: its row chosen, « Écrire »
  await app.locator('.draw-layer').nth(1).locator('.draw-layer-pick').click();
  // the layers opened over the bars (the drawer of their pill): closed, « Écrire » in reach
  if (await app.locator('.draw-layerbox.is-folded.is-open').count()) await app.locator('.draw-layers-close').click();
  await app.getByRole('button', { name: 'Écrire' }).click();
  check(
    await until(async () => (await box.count()) === 1, 8000),
    'book text tools: the text under the stroke written again, by its row and « Écrire »',
  );
  await box.focus();
  await p.page.keyboard.press('Control+End');
  await p.page.keyboard.type(' La suite.');
  await app.getByRole('button', { name: 'Terminé' }).click();
  await until(async () => (await app.locator('.draw-rich-box').count()) === 0, 8000);
  if ((await app.locator('.draw-layer').count()) === 0)
    await app
      .getByRole('button', { name: /^Calques / })
      .first()
      .click();
  await until(async () => (await app.locator('.draw-layer').count()) === 2, 8000);
  check(
    (await layerNames(app))[1]?.startsWith('Texte riche'),
    'book text tools: the text written again, still under the stroke',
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
  const where = `${w} × ${h}`;
  const rest = await covered(app);
  check(rest.length === 0, `book text tools: ${where} — the page's controls in reach (${rest.join(', ') || 'all'})`);
  const box = await writing(p, app);
  const bar = app.locator('.rt-box-tools');
  const more = bar.getByRole('button', { name: 'Plus d’outils' });
  const short = (await more.count()) > 0;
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
  await done(p, app, w, h, 'light');
  check(await saved(app), `book text tools: ${where} — written`);
  await p.page.close();
}

/** In the dark: the text opened, its level's controls in reach, « Terminé ». */
async function darkAt(L, w, h) {
  const p = await panel(L, { w, h, colors: 'dark' });
  await openBook(p.frame);
  const app = pane(p.frame);
  await app.locator('.mph-studio .draw-editor').waitFor({ timeout: 20000 });
  await writing(p, app);
  await done(p, app, w, h, 'dark');
  await p.page.close();
}

export async function textTools(L) {
  await textPage(L);
  for (const [i, [w, h]] of SIZES.entries()) await toolsAt(L, w, h, `${18 + i},5`);
  for (const [w, h] of SIZES) await darkAt(L, w, h);
}
