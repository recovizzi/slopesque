// The glass's contrast in a book's page editor (R2-02, openspec add-book-app round r2): every text and icon of its
// surfaces, measured (../contrast.mjs: 4.5:1 for a text, 3:1 for an icon, against what is composed behind it), in both
// tones of the interface (« sombre », « givrée ») and both themes of the app — the editor (its tools, its top bar, the
// page's button, the colours, the zoom, the layers in their drawer), the page's menu, « Plus d'outils », a layer's
// « ⋯ », « Insérer » and its pickers (a sticker, an emoji), the Texte riche's bar while the page's text is written, its
// menus and a sub-menu — at 780 px; the editor and the text's bar at 360 px; « Plus d'outils » of the text's bar and
// its « Taille du texte » in a low panel (780 × 420). The shots `R2-02-book-<surface>-<tone>-app-<theme>-<width>`.
import { check, shot, until } from '../lib.mjs';
import { lowContrast, sayLow, settled } from '../contrast.mjs';
import { drag, tool } from '../draw/setup.mjs';
import { chooseTool, editor, setTone } from './page-editor.mjs';
import { create, newBookWindow, openBook, pane, panel } from './setup.mjs';

const TITLE = 'Les couleurs du verre';
const TONES = ['dark', 'frost'];
/** What the editor shows that is the page's, not its interface: the text being written. */
const PAGE = '.draw-rich-box';

/** The surfaces of `selector` measured, a check per surface; its shot. */
async function measured(p, selector, what, name) {
  const low = await lowContrast(p.frame, selector, { skip: PAGE });
  check(low.length === 0, `book glass contrast: ${what} (${low.length ? sayLow(low) : 'every text and icon'})`);
  await shot(p.page, name);
}

/** A menu opened by `open` (a click), measured, closed by Échap. */
async function menu(p, open, what, name) {
  await open();
  const shown = p.frame.locator('.menu, .pop').first();
  await shown.waitFor({ timeout: 5000 });
  await measured(p, '.menu, .pop', what, name);
  await p.page.keyboard.press('Escape');
  await until(async () => (await p.frame.locator('.menu, .pop').count()) === 0, 3000);
}

/** The book of this step: its first page drawn, then made a text page (its text written at once, then ended). */
async function makeBook(L) {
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
  await box.waitFor({ timeout: 10000 });
  await box.click();
  await p.page.keyboard.type('Il était une fois.');
  await app.getByRole('button', { name: 'Terminé' }).click();
  await until(async () => (await app.locator('.draw-rich-box').count()) === 0, 8000);
  // the page kept before the panel goes: the next panels open it with its layers
  await until(async () => (await app.locator('.mph-save').innerText()) === 'Enregistré', 15000);
  await p.page.close();
}

/** The book opened in a `w` × `h` panel in `colors`. */
async function opened(L, size) {
  const p = await panel(L, size);
  await openBook(p.frame);
  const app = pane(p.frame);
  await app
    .locator('.mph-book-open', { hasText: TITLE })
    .first()
    .click()
    .catch(() => {});
  await editor(app).waitFor({ timeout: 20000 });
  await p.page.mouse.move(5, 5);
  return { p, app };
}

/** The page's text written (its box open): a double click on the page's middle, where its text is. */
async function writing(p, app) {
  const box = app.locator('.draw-rich-box .ProseMirror');
  if (!(await box.count())) {
    if (await tool(app, 'Sélection').isVisible()) await tool(app, 'Sélection').click();
    const board = await app.locator('.draw-free').boundingBox();
    await p.page.mouse.dblclick(board.x + board.width / 2, board.y + board.height / 3);
  }
  await box.waitFor({ timeout: 10000 });
  await p.page.mouse.move(5, 5);
  return app.locator('.rt-box-tools');
}

/** Writing ended (« ✓ Terminé »). */
async function ended(app) {
  await app.getByRole('button', { name: 'Terminé' }).click();
  await until(async () => (await app.locator('.draw-rich-box').count()) === 0, 8000);
}

/** Every surface at 780 px, in one tone of one theme. */
async function wide(p, app, tone, colors) {
  const at = `${tone}-app-${colors}-780`,
    say = `${tone === 'dark' ? 'sombre' : 'givrée'}, app ${colors === 'dark' ? 'sombre' : 'claire'}, 780 px`;
  const f = p.frame;
  await measured(p, '.mph-studio .draw-editor', `the editor (${say})`, `R2-02-book-page-${at}`);
  await menu(
    p,
    () => app.locator('.mph-page-title').getByRole('button').click(),
    `the page’s menu (${say})`,
    `R2-02-book-page-menu-${at}`,
  );
  await menu(
    p,
    () => app.getByRole('button', { name: 'Plus d’outils' }).click(),
    `« Plus d’outils » (${say})`,
    `R2-02-book-tools-more-${at}`,
  );
  // the layers in their drawer (a low editor: a pill), and a layer's « ⋯ »
  const pill = app.getByRole('button', { name: /^Calques / }).first();
  for (let i = 0; i < 3 && !(await app.locator('.draw-layer').count()); i++) {
    await pill.click();
    await app
      .locator('.draw-layer')
      .first()
      .waitFor({ timeout: 3000 })
      .catch(() => {});
  }
  await p.page.mouse.move(5, 5);
  await measured(p, '.mph-studio .draw-editor', `the layers (${say})`, `R2-02-book-layers-${at}`);
  await menu(
    p,
    () => app.getByRole('button', { name: 'Actions du calque' }).first().click(),
    `a layer’s « ⋯ » (${say})`,
    `R2-02-book-layer-menu-${at}`,
  );
  await app.locator('.draw-layers').getByRole('button', { name: 'Fermer' }).click();
  // « Insérer »: its options, its pickers
  await chooseTool(f, app, 'Insérer');
  const options = app.getByRole('group', { name: 'Réglages : Insérer' });
  await options.waitFor();
  await measured(p, '.mph-studio .draw-editor', `« Insérer » and its options (${say})`, `R2-02-book-insert-${at}`);
  await menu(
    p,
    () => options.getByRole('button', { name: 'Sticker' }).click(),
    `« Insérer › Sticker » (${say})`,
    `R2-02-book-insert-sticker-${at}`,
  );
  await options.getByRole('button', { name: 'Emoji' }).click();
  const emoji = f.locator('.emoji-pop:not([hidden])');
  await emoji.locator('button.emoji').first().waitFor({ timeout: 10000 });
  await measured(p, '.emoji-pop', `« Insérer › Emoji » (${say})`, `R2-02-book-insert-emoji-${at}`);
  await p.page.keyboard.press('Escape');
  await tool(app, 'Sélection').click();
  // the Texte riche's bar, its menus, a sub-menu
  const bar = await writing(p, app);
  await measured(p, '.mph-studio .draw-editor', `the Texte riche’s bar (${say})`, `R2-02-book-text-${at}`);
  await menu(
    p,
    () => bar.getByRole('button', { name: 'Style du paragraphe' }).click(),
    `the text’s styles (${say})`,
    `R2-02-book-text-styles-${at}`,
  );
  // the size: its own menu, or folded in « Plus d'outils » when the bar is short
  await bar.getByRole('button', { name: /^Insérer/ }).waitFor({ timeout: 5000 });
  const more = bar.getByRole('button', { name: 'Plus d’outils' });
  const folded = (await more.count()) > 0;
  await menu(
    p,
    () => (folded ? more : bar.getByRole('button', { name: 'Taille du texte' })).click(),
    `the text’s ${folded ? '« Plus d’outils »' : 'size'} (${say})`,
    `R2-02-book-text-${folded ? 'more' : 'size'}-${at}`,
  );
  await menu(
    p,
    () => bar.getByRole('button', { name: /^Insérer/ }).click(),
    `the text’s « Insérer » (${say})`,
    `R2-02-book-text-insert-${at}`,
  );
  await ended(app);
}

export async function glassContrast(L) {
  await makeBook(L);
  for (const colors of ['light', 'dark']) {
    const { p, app } = await opened(L, { w: 780, h: 620, colors });
    for (const tone of TONES) {
      check(await setTone(app, tone), `book glass contrast: the interface ${tone}`);
      await settled(p.frame);
      await wide(p, app, tone, colors);
    }
    await p.page.close();
  }
  // narrow: the editor and the text's bar
  for (const colors of ['light', 'dark']) {
    const { p, app } = await opened(L, { w: 360, h: 620, colors });
    for (const tone of TONES) {
      await setTone(app, tone);
      const at = `${tone}-app-${colors}-360`;
      await measured(p, '.mph-studio .draw-editor', `the editor (${at})`, `R2-02-book-page-${at}`);
      await writing(p, app);
      await measured(p, '.mph-studio .draw-editor', `the Texte riche’s bar (${at})`, `R2-02-book-text-${at}`);
      await ended(app);
    }
    await p.page.close();
  }
  // low: the text's « Plus d'outils » and its « Taille du texte »
  for (const colors of ['light', 'dark']) {
    const { p, app } = await opened(L, { w: 780, h: 420, colors });
    for (const tone of TONES) {
      await setTone(app, tone);
      const at = `${tone}-app-${colors}-780x420`;
      const bar = await writing(p, app);
      await bar.getByRole('button', { name: 'Plus d’outils' }).click();
      await p.frame.locator('.menu').first().waitFor({ timeout: 5000 });
      await measured(p, '.menu', `the text’s « Plus d’outils » (${at})`, `R2-02-book-text-more-${at}`);
      await p.frame.getByRole('menuitem', { name: /^Taille du texte/ }).click();
      await p.frame.getByText('Par défaut').first().waitFor({ timeout: 5000 });
      await measured(
        p,
        '.menu',
        `the text’s « Plus d’outils › Taille du texte » (${at})`,
        `R2-02-book-text-more-size-${at}`,
      );
      await p.page.keyboard.press('Escape');
      await p.page.keyboard.press('Escape');
      await ended(app);
    }
    await p.page.close();
  }
}
