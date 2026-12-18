// Texte on a book's page (openspec add-book-app, « Boîte d'écriture »; spec draw-app « Texte et
// polices »): its size in points, the rich text's unit — at 100 % « Hg » at 24 pt in Texte and the same made a rich
// text draw letters of the same height (3 %; 24 pt at 300 dpi: 100 px) —; a drag draws a text box, the same as in the
// Dessin, its vertical alignment beside the horizontal one in Texte's options; typed until it is full, the text
// shrinks and the box says so under it, readable and inside the view; « Accepter la taille réduite » makes the fitted
// size the text's own (the note gone); made a rich text, the box keeps its box, and its writing tools show
// « Alignement vertical » right after « Alignement »; the chosen rich text's options have no vertical alignment of
// their own. In 780 and 360 px panels, light and dark, for the captures; each book deleted after.
import { check, shot, until } from '../lib.mjs';
import { settled } from '../contrast.mjs';
import { inside } from '../page.mjs';
import { boardArea, centre, drag, grab, tool } from '../draw/setup.mjs';
import { cardAction, create, EDITOR_LOAD, newBookWindow, openBook, pane, panel, toHome } from './setup.mjs';

const TITLE = 'La boîte de texte';
const WORDS = 'Il était une fois une petite fille qui aimait les histoires du soir. ';
const PX_PER_PT = 300 / 72;

/** The rows of `after` where a pixel differs from `before`: the ink's height (0: none). */
function inkHeight(before, after) {
  let top = -1,
    bottom = -1;
  for (let y = 0; y < after.height; y++)
    for (let x = 0; x < after.width; x++) {
      const i = (y * after.width + x) * 4;
      const d = Math.max(...[0, 1, 2].map(k => Math.abs(after.data[i + k] - before.data[i + k])));
      if (d > 60) {
        if (top < 0) top = y;
        bottom = y;
        break;
      }
    }
  return top < 0 ? 0 : bottom - top + 1;
}

/** A new book, its first page in the editor. */
async function newBook(L, w, colors) {
  const p = await panel(L, { w, h: 620, colors });
  await openBook(p.frame);
  const app = pane(p.frame);
  await toHome(p.frame);
  await create(p.frame, await newBookWindow(p.frame), `${TITLE} ${w} ${colors}`);
  await app.locator('.mph-studio .draw-editor').waitFor({ timeout: EDITOR_LOAD });
  return { p, app };
}

/** The book `title` deleted, from the home: the steps after find the home as it was. */
async function removeBook(p, app, title) {
  await app.getByRole('button', { name: 'Retour' }).click();
  await app.locator('.mph-home').waitFor({ timeout: 10000 });
  await cardAction(p.frame, title, 'Supprimer…');
  const confirm = p.frame.getByRole('alertdialog').or(p.frame.getByRole('dialog', { name: /Supprimer ce livre/ }));
  await confirm.getByRole('button', { name: 'Supprimer', exact: true }).click();
  await app.getByRole('button', { name: `Actions : ${title}` }).waitFor({ state: 'detached', timeout: 10000 });
}

/** A point text `words` written at (x, y) with Texte, the writing ended (the text chosen). */
async function pointText(p, app, x, y, words) {
  await tool(app, 'Texte').click();
  await p.page.mouse.click(x, y);
  await until(() => p.frame.evaluate(() => document.activeElement?.tagName === 'TEXTAREA'), 5000);
  await p.page.keyboard.type(words);
  await p.page.keyboard.press('Escape');
}

/** The chosen text made a rich text (Sélection, « Texte riche »): its box opens. */
async function makeRich(app) {
  await tool(app, 'Sélection').click();
  await app.getByRole('button', { name: 'Texte riche', exact: true }).click();
  await app.locator('.draw-rich-box .ProseMirror').waitFor({ timeout: 10000 });
}

/** The rich text's writing ended, nothing chosen any more (no outline over the page). */
async function endRich(p, app, empty) {
  await app.getByRole('button', { name: 'Terminé' }).click();
  await until(async () => (await app.locator('.draw-rich-box').count()) === 0, 8000);
  await p.page.mouse.click(empty.x, empty.y);
}

/** At 100 %: « Hg » at 24 pt as a point text and as a rich text, their letters the same height. */
async function sameSize(p, app, colors) {
  await tool(app, 'Texte').click();
  const slider = app.getByRole('slider', { name: 'Taille' });
  check((await slider.inputValue()) === '18', `book text: Texte's first size 18 pt (${await slider.inputValue()})`);
  await slider.fill('24');
  await slider.press('Enter');
  const zoom = app.locator('.draw-zoom');
  const fitted = (await zoom.innerText()).trim();
  await app.locator('.draw-editor').press('Control+1');
  await until(async () => (await zoom.innerText()).trim() === '100 %', 5000);
  await settled(p.frame);
  const c = await centre(boardArea(app));
  const clipA = { x: Math.round(c.x - 330), y: Math.round(c.y - 90), width: 220, height: 180 };
  const clipB = { x: Math.round(c.x + 20), y: Math.round(c.y - 90), width: 220, height: 180 };
  const empty = [await grab(p, clipA), await grab(p, clipB)];
  await pointText(p, app, clipA.x + 60, c.y, 'Hg');
  await pointText(p, app, clipB.x + 60, c.y, 'Hg');
  await makeRich(app);
  await endRich(p, app, { x: c.x, y: c.y + 180 });
  let heights = [0, 0];
  await until(async () => {
    heights = [inkHeight(empty[0], await grab(p, clipA)), inkHeight(empty[1], await grab(p, clipB))];
    return heights[1] > 0 && Math.abs(heights[0] - heights[1]) <= heights[0] * 0.03;
  }, 10000);
  const [point, rich] = heights;
  const em = 24 * PX_PER_PT;
  check(
    point > em * 0.5 && point < em * 1.3 && Math.abs(point - rich) <= point * 0.03,
    `book text: at 100 %, « Hg » at 24 pt the same in Texte and in the rich text (${point} and ${rich} px high, 24 pt = ${em.toFixed(0)} px)`,
  );
  await shot(p.page, `text-box-same-size-${colors}-780`);
  await app.locator('.draw-editor').press('Control+0');
  await until(async () => (await zoom.innerText()).trim() === fitted, 5000);
  await settled(p.frame);
}

/** A box drawn with Texte at the fitted view, typed until full: its note, « Accepter la taille réduite »; then made
 *  rich: its tools' alignments. */
async function boxOnPage(p, app, w, colors) {
  const where = `${w} px ${colors}`;
  await tool(app, 'Texte').click();
  const c = await centre(boardArea(app));
  const half = Math.min(110, w / 2 - 50);
  const a = { x: c.x - half, y: c.y - 80 },
    b = { x: c.x + half, y: c.y - 20 };
  await drag(p, [a, b], { steps: 8 });
  await until(() => p.frame.evaluate(() => document.activeElement?.tagName === 'TEXTAREA'), 5000);
  check(
    (await app.locator('.draw-rich-box').count()) === 0,
    `book text: ${where} — a drag with Texte draws a text box (a plain text, as in the Dessin)`,
  );
  await p.page.keyboard.type(WORDS.repeat(3));
  await p.page.keyboard.press('Escape');
  const note = app.locator('.draw-fit-note');
  // more words until it is full (a click on the text writes it again, Ctrl+Fin: after its last word)
  for (let i = 0; i < 6 && !(await until(async () => (await note.count()) === 1, 1500)); i++) {
    await p.page.mouse.click((a.x + b.x) / 2, (a.y + b.y) / 2);
    await until(() => p.frame.evaluate(() => document.activeElement?.tagName === 'TEXTAREA'), 5000);
    await p.page.keyboard.press('Control+End');
    await p.page.keyboard.type(WORDS.repeat(2));
    await p.page.keyboard.press('Escape');
  }
  check(
    await until(async () => (await note.count()) === 1, 5000),
    `book text: ${where} — the full box shrinks its text and says so (${await note.innerText().catch(() => '')})`,
  );
  check(await inside(note), `book text: ${where} — the note inside the view`);
  const nb = await note.boundingBox();
  check(nb.width >= Math.min(240, w - 20), `book text: ${where} — the note readable (${nb.width.toFixed(0)} px wide)`);
  await shot(p.page, `text-box-drawn-${colors}-${w}`);
  await shot(p.page, `text-box-fit-note-${colors}-${w}`);
  await note.getByRole('button', { name: 'Accepter la taille réduite' }).click();
  check(
    await until(async () => (await note.count()) === 0, 5000),
    `book text: ${where} — « Accepter la taille réduite »: the note gone`,
  );
  await shot(p.page, `text-box-size-accepted-${colors}-${w}`);
  // its vertical alignment beside the horizontal one, in Texte's options
  await tool(app, 'Texte').click();
  const bar = await app
    .getByRole('button')
    .evaluateAll(bs => bs.map(x => x.getAttribute('aria-label') ?? '').filter(n => n.startsWith('Alignement')));
  check(
    bar.length < 2 || (bar[0].startsWith('Alignement :') && bar[1].startsWith('Alignement vertical :')),
    `book text: ${where} — Texte's vertical alignment right after its alignment (${bar.join(', ')})`,
  );
  // made rich: the box kept, its writing tools' alignments side by side
  await makeRich(app);
  const tools = app.locator('.rt-box-tools');
  const names = await tools.getByRole('button').evaluateAll(bs => bs.map(x => x.getAttribute('aria-label')));
  const short = (await tools.getByRole('button', { name: 'Plus d’outils' }).count()) > 0;
  check(
    names.indexOf('Alignement vertical') === names.indexOf('Alignement') + 1 || (short && names.includes('Alignement')),
    `book text: ${where} — the rich text's « Alignement vertical » right after « Alignement » (${names.join(', ')})`,
  );
  if (names.includes('Alignement vertical')) {
    await tools.getByRole('button', { name: 'Alignement vertical' }).click();
    await p.frame.getByRole('menuitemradio', { name: /En haut/ }).waitFor({ timeout: 5000 });
    await shot(p.page, `text-box-vertical-align-${colors}-${w}`);
    await p.page.keyboard.press('Escape');
  }
  await app.getByRole('button', { name: 'Terminé' }).click();
  await until(async () => (await app.locator('.draw-rich-box').count()) === 0, 8000);
  check(
    (await until(async () => (await app.getByRole('button', { name: 'Écrire' }).count()) === 1, 5000)) &&
      (await app.getByRole('button', { name: /^Alignement vertical/ }).count()) === 0,
    `book text: ${where} — the chosen rich text's options: « Écrire », no vertical alignment of their own`,
  );
  await shot(p.page, `text-box-rich-options-${colors}-${w}`);
}

export async function textBox(L) {
  for (const w of [780, 360])
    for (const colors of ['light', 'dark']) {
      const { p, app } = await newBook(L, w, colors);
      if (w === 780) await sameSize(p, app, colors);
      await boxOnPage(p, app, w, colors);
      await removeBook(p, app, `${TITLE} ${w} ${colors}`);
      await p.page.close();
    }
}
