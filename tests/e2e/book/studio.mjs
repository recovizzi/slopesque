// The studio (openspec add-book-app, book-app « Atelier », « Barre du livre », « Liste des pages », « Propriétés de la
// page, du livre et des sons », « Fond de page », « Mode texte riche », « Enregistrement et versions »,
// « Couvertures »): in a wide panel, the pages by spread, « ‹ Page 1 / 12 › », PageDown; a « Page texte » added and
// written at once in the Texte riche's box, « Terminé », its picture on the page; a background from the Page tab; the
// Livre tab; a cover's properties; a version saved by Ctrl+S, the versions' window; the panel opened again: the pages,
// the text and the background kept. In a normal panel, the strip and the drawer of the properties; in a low one, the
// note said once. Light and dark.
import { check, shot, until } from '../lib.mjs';
import { BOOKS } from './home.mjs';
import { back, openBook, pane, panel } from './setup.mjs';
import { drag, layerNames, tool } from '../draw/setup.mjs';

const nav = app => app.locator('.mph-page-nav-label').innerText();
const saved = app => until(async () => (await app.locator('.mph-save').innerText()) === 'Enregistré', 15000);
const thumbs = app => app.locator('.mph-pages.is-column .mph-thumb');

/** The book `title` open from the home (or already open). */
async function openTitled(f, title) {
  const app = pane(f);
  const card = app.locator('.mph-book-open', { hasText: title });
  if (await card.count()) await card.click();
  await app.locator('.mph-studio .draw-editor').waitFor({ timeout: 20000 });
  return app;
}

export async function studio(L) {
  const p = await panel(L, { w: 1280, h: 760 });
  const f = p.frame;
  await openBook(f);
  const app = await openTitled(f, BOOKS[0]);
  await p.page.mouse.move(5, 5);
  check(
    (await app.locator('.mph-pages.is-column').count()) === 1 &&
      (await app.locator('.mph-props.is-column').count()) === 1 &&
      (await thumbs(app).count()) === 14,
    'book studio: wide — the pages’ column (14 pages), the editor, the properties’ column',
  );
  check(/Page 1\s*\/\s*12/.test(await nav(app)), 'book studio: « ‹ Page 1 / 12 › »');
  await app
    .locator('.mph-editor-pane')
    .click({ position: { x: 5, y: 5 } })
    .catch(() => {});
  await p.page.keyboard.press('PageDown');
  check(await until(async () => /Page 2\s*\/\s*12/.test(await nav(app))), 'book studio: PageDown — the next page');
  await shot(p.page, '93-book-studio-wide');

  // a « Page texte » added after the page open, written at once
  await app.locator('.mph-pages.is-column').getByRole('button', { name: 'Page', exact: true }).click();
  await f.getByRole('menuitem', { name: 'Page texte' }).click();
  const box = app.locator('.draw-rich-box .ProseMirror');
  check(
    (await until(async () => (await box.count()) === 1, 10000)) && /Page 3\s*\/\s*14/.test(await nav(app)),
    'book studio: « + Page › Page texte » — a text page after the open one (and a blank one: still even), written at once',
  );
  await box.click();
  const SENTENCE = 'Il était une fois un chat qui dormait au soleil.';
  await p.page.keyboard.type(SENTENCE);
  await shot(p.page, '93-book-studio-rich');
  // Annuler / Rétablir are the text's while it is written
  await p.page.keyboard.press('Control+z');
  const undone = await until(async () => (await box.innerText()).trim() !== SENTENCE);
  await p.page.keyboard.press('Control+Shift+z');
  check(
    undone && (await until(async () => (await box.innerText()).trim() === SENTENCE)),
    'book studio: Ctrl+Z / Ctrl+Maj+Z while writing — the text’s own undo and redo',
  );
  await app.getByRole('button', { name: 'Terminé' }).click();
  check(
    await until(async () => (await app.locator('.draw-rich-box').count()) === 0, 8000),
    'book studio: « Terminé » — back to the page',
  );
  check(await saved(app), 'book studio: the page written (« Enregistré »)');

  // a stroke drawn over the text stays over it
  const board = await app.locator('.draw-free').boundingBox();
  const c = { x: board.x + board.width / 2, y: board.y + board.height / 2 };
  await tool(app, 'Pinceau').click();
  await drag(p, [
    { x: c.x - 60, y: c.y - 20 },
    { x: c.x, y: c.y + 20 },
    { x: c.x + 60, y: c.y - 10 },
  ]);
  const pill = app.getByRole('button', { name: /^Calques / }).first();
  check(await until(async () => /2\/10/.test(await pill.innerText()), 8000), 'book studio: a stroke — 2 layers of 10');
  if ((await app.locator('.draw-layer').count()) === 0) await pill.click();
  await until(async () => (await app.locator('.draw-layer').count()) === 2);
  const names = await layerNames(app);
  check(
    names.length === 2 && names[1].startsWith('Texte riche'),
    `book studio: the stroke over the text in the layers (${names.join(', ')})`,
  );
  await tool(app, 'Sélection').click();
  check(await saved(app), 'book studio: the stroke written');

  // a background colour from the Page tab
  await app.getByRole('group', { name: 'Couleur du fond' }).getByRole('button', { name: 'Couleur #c4e6fb' }).click();
  check(await saved(app), 'book studio: a background colour, written');
  await shot(p.page, '93-book-studio-background');
  await app.getByRole('tab', { name: 'Livre' }).click();
  await shot(p.page, '93-book-studio-book-tab');
  await app.getByRole('tab', { name: 'Page' }).click();

  // the front cover's properties
  await thumbs(app).first().click();
  check(await until(async () => /C1/.test(await nav(app))), 'book studio: the front cover open (« C1 »)');
  await shot(p.page, '93-book-studio-cover');

  // a version by Ctrl+S
  await app
    .locator('.mph-editor-pane')
    .click({ position: { x: 5, y: 5 } })
    .catch(() => {});
  await p.page.keyboard.press('Control+s');
  const save = f.getByRole('dialog', { name: 'Enregistrer une version' });
  await save.waitFor({ timeout: 8000 });
  await save.getByRole('textbox').fill('Avant la mer');
  await save.getByRole('button', { name: 'Enregistrer' }).click();
  await save.waitFor({ state: 'detached', timeout: 10000 });
  await app.getByRole('button', { name: /^Versions/ }).click();
  await f.getByRole('menuitem', { name: 'Toutes les versions…' }).click();
  const versions = f.getByRole('dialog', { name: /^Versions de/ });
  check(
    await until(async () => (await versions.getByText('Avant la mer').count()) > 0, 8000),
    'book studio: Ctrl+S — a version saved, in the versions’ window',
  );
  await shot(p.page, '93-book-studio-versions');
  await versions.getByRole('button', { name: 'Fermer' }).first().click();
  await p.page.close();

  // the panel opened again: the book as it was left
  const q = await panel(L, { w: 1280, h: 760 });
  await openBook(q.frame);
  const again = await openTitled(q.frame, BOOKS[0]);
  check(
    (await until(async () => (await thumbs(again).count()) === 16, 10000)) &&
      (await until(async () => (await again.locator('.mph-thumb[data-index="3"] img').count()) === 1, 15000)),
    'book studio: the panel opened again — the 16 pages kept, the text page’s thumbnail made',
  );
  await q.page.close();

  // normal and low panels, light and dark
  for (const colors of ['light', 'dark']) {
    const n = await panel(L, { w: 780, h: 620, colors });
    await openBook(n.frame);
    const a = await openTitled(n.frame, BOOKS[0]);
    await n.page.mouse.move(5, 5);
    check(
      (await a.locator('.mph-pages.is-strip').count()) === 1 && (await a.locator('.mph-props.is-column').count()) === 0,
      `book studio: normal (${colors}) — the strip of pages, no properties’ column`,
    );
    await a.getByRole('button', { name: 'Propriétés' }).click();
    const drawer = a.locator('.mph-props.is-drawer.is-open');
    check(
      await until(
        async () =>
          (await drawer.count()) === 1 && (await drawer.evaluate(el => getComputedStyle(el).transform)) === 'none',
      ),
      `book studio: « Propriétés » — the drawer (${colors})`,
    );
    await shot(n.page, `93-book-studio-drawer-${colors}`);
    await n.page.close();
    const low = await panel(L, { w: 360, h: 420, colors });
    await openBook(low.frame);
    const b = await openTitled(low.frame, BOOKS[0]);
    await low.page.mouse.move(5, 5); // the rail's tooltip gone
    check(
      (await b.locator('.mph-pages').count()) === 0 && (await b.locator('.mph-low-note').count()) === 1,
      `book studio: low (${colors}) — no strip, the note to make it bigger`,
    );
    await shot(low.page, `93-book-studio-low-${colors}`);
    await b.getByRole('button', { name: 'Compris' }).click();
    check(
      await until(async () => (await b.locator('.mph-low-note').count()) === 0),
      `book studio: « Compris » — the note gone (${colors})`,
    );
    check(await back(low.frame, BOOKS[0]), `book studio: « Retour » — the home (${colors})`);
    await low.page.close();
  }
}
