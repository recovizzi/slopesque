// The binding (openspec add-book-app, « Reliure d'un livre », « Couvertures, tranche et gardes »; spec D-17, F-040b,
// F-062b, F-069c, F-193b): Léa makes a « Non relié (agrafé) » book of 14 pages — « Nouveau livre » with the binding and
// the finish, light and dark, 780 and 360 px, the pages left as typed (no grid of 4 while making it) —, finds it in
// Livre › Reliure (no « Tranche », its « Gardes » printed on the back of the cover sheet, no print line), opens its
// front cover (a page's marks) and colours it, then exports
// it: the print report says the × 4 (printing only) with its fix, the printer's interior pages, the cover PDF in two
// spreads without a spine (2W × H trimmed, 3 mm of bleed; its inside the endpaper edge to edge), the EPUB (its
// endpapers in its spine, facing page 1 and the last page, at the pages' size) and the single HTML whose manifest says
// the binding, with neither board nor spine. « Dos carré collé »: book/perfect.mjs.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { check, OUT, shot, until } from '../lib.mjs';
import { readEpub, readHtml, readPdf } from './files.mjs';
import { chooseOutput, download, epubSpine, openFinish } from './outputs.mjs';
import { EDITOR_LOAD, newBookWindow, openBook, pane, panel, toHome } from './setup.mjs';

export const TITLE = 'Le petit journal';
/** Its interior pages: not a multiple of 4 (the print report's advice). */
const PAGES = 14;
const SIZES = [
  { w: 780, h: 620 },
  { w: 360, h: 620 },
];
/** The square book's finished size and the bleed (mm). */
export const TRIM = 216,
  BLEED = 3;
export const near = (a, b) => Math.abs(a - b) < 0.05;
/** The help line of a soft cover's « Gardes ». */
const SOFT_ENDPAPERS = 'Imprimées au dos de la feuille de couverture, bord à bord';

/** The book written (« Enregistré »): a change kept before its panel closes. */
export const saved = app => until(async () => (await app.locator('.mph-save').innerText()) === 'Enregistré', 20000);

/** The page `n` (from 1) of a PDF as a picture beside the screenshots (`name`.png), when pdftoppm is there. */
export function pdfShot(file, n, name) {
  try {
    const base = path.join(OUT, name);
    execFileSync('pdftoppm', ['-r', '40', '-png', '-f', String(n), '-l', String(n), '-singlefile', file, base]);
  } catch {
    console.log(`(no picture of ${name}: pdftoppm missing)`);
  }
}

/** The app on its home (the studio of the book left open: « Retour »). */
export async function home(f) {
  await openBook(f);
  await toHome(f);
}

/** « Nouveau livre » filled for a soft book (the paper finish). */
async function softWindow(f) {
  const dialog = await newBookWindow(f);
  await dialog.getByRole('textbox', { name: /^Titre/ }).fill(TITLE);
  await dialog
    .getByRole('group', { name: 'Reliure' })
    .getByRole('button', { name: /^Non relié/ })
    .click();
  await dialog.getByRole('button', { name: 'Papier', exact: true }).click();
  return dialog;
}

/** The stapled book `binding` makes (its pages as typed there), made alone: the seed of a step run without it. */
export async function stapledBook(L) {
  const p = await panel(L, { w: 780, h: 620 });
  const app = pane(p.frame);
  await home(p.frame);
  const dialog = await softWindow(p.frame);
  const pages = dialog.getByRole('spinbutton', { name: 'Pages intérieures' });
  await pages.fill(String(PAGES));
  await pages.press('Enter');
  await dialog.getByRole('button', { name: 'Créer', exact: true }).click();
  await app.locator('.mph-studio .draw-editor').waitFor({ timeout: EDITOR_LOAD });
  await saved(app);
  await p.page.close();
}

/** The properties' tab `tab` (Livre, Page), from the drawer when the panel has no column for them. */
export async function propsTab(app, tab = 'Livre') {
  const open = app.getByRole('button', { name: 'Propriétés', exact: true });
  if (await open.count()) await open.click();
  await app.getByRole('tab', { name: tab }).click();
  return app.locator('.mph-props.is-open, .mph-props.is-column').first();
}

/** The windows and the properties at each size and colour; the book made once (light, 780 px). */
async function screens(L) {
  for (const colors of ['light', 'dark'])
    for (const { w, h } of SIZES) {
      const p = await panel(L, { w, h, colors });
      const f = p.frame,
        app = pane(f);
      const name = what => `binding-stapled-${what}-${colors}-${w}`;
      await home(f);
      const made = (await app.locator('.mph-book-title', { hasText: TITLE }).count()) > 0;
      const dialog = await softWindow(f);
      await shot(p.page, name('newbook'));
      if (made) await dialog.getByRole('button', { name: 'Annuler' }).click();
      else {
        const pages = dialog.getByRole('spinbutton', { name: 'Pages intérieures' });
        await pages.fill(String(PAGES));
        await pages.press('Enter');
        check(
          (await pages.inputValue()) === String(PAGES),
          `book binding: « Non relié (agrafé) » keeps ${PAGES} interior pages as typed (no grid of 4)`,
        );
        await dialog.getByRole('button', { name: 'Créer', exact: true }).click();
        await app.locator('.mph-studio .mph-editor-pane').waitFor({ timeout: 15000 });
      }
      if (made) await app.locator('.mph-book-open', { hasText: TITLE }).first().click();
      await app.locator('.mph-studio .draw-editor').waitFor({ timeout: EDITOR_LOAD });
      const props = await propsTab(app);
      const text = await props.innerText();
      check(
        /Non relié \(agrafé\)/.test(text) &&
          /Gardes/.test(text) &&
          text.includes(SOFT_ENDPAPERS) &&
          !/Tranche/.test(text) &&
          !/il manque|par 4|Ajouter \d+ page/.test(text),
        `book binding: Livre › Reliure says « Non relié (agrafé) », its « Gardes » printed on the back of the cover sheet, no spine, no print line (${w} px, ${colors})`,
      );
      await shot(p.page, name('settings'));
      await p.page.keyboard.press('Escape');
      await app.locator('.mph-thumb').first().click();
      check(
        await until(async () => (await app.locator('.mph-thumb.is-current[data-index="0"]').count()) === 1, 5000),
        `book binding: the front cover open, edited like a page (${w} px, ${colors})`,
      );
      const page = await propsTab(app, 'Page');
      // a coloured cover: the endpaper (auto) its colour lightened, seen in the cover PDF's inside
      if (!made)
        await page
          .getByRole('group', { name: 'Couleur du fond' })
          .getByRole('button', { name: 'Couleur #c4e6fb' })
          .click();
      check(await saved(app), `book binding: the cover's colour written (${w} px, ${colors})`);
      const endpapers = page.getByRole('heading', { name: 'Gardes' });
      check((await endpapers.count()) === 1, `book binding: the front cover's « Gardes » encart (${w} px, ${colors})`);
      check(
        (await page.innerText()).includes(SOFT_ENDPAPERS),
        `book binding: its help line, printed on the back of the cover sheet (${w} px, ${colors})`,
      );
      await endpapers.scrollIntoViewIfNeeded();
      await shot(p.page, `binding-stapled-endpapers-${colors}-${w}`);
      await p.page.keyboard.press('Escape');
      await p.page.close();
    }
}

/** « Terminer » › PDF › Imprimeur and the single HTML: the files read back. */
async function exports(L) {
  const p = await panel(L, { w: 780, h: 720 });
  await home(p.frame);
  const win = await openFinish(p.frame, TITLE);
  await win.getByRole('button', { name: 'Suivant' }).click();
  await chooseOutput(win, 'PDF');
  await win.getByRole('button', { name: 'Imprimeur', exact: true }).click();
  const report = win.getByRole('region', { name: 'Rapport d’impression' });
  check(
    await until(async () => /il manque 2 pages intérieures/.test(await report.innerText()), 10000),
    'book binding: the print report says the × 4, for printing',
  );
  check((await report.getByRole('button', { name: 'Ajouter 2 pages' }).count()) === 1, 'book binding: its fix offered');
  await shot(p.page, 'binding-stapled-print-check-light-780');
  const print = await readPdf(await download(p, win, /^Pages intérieures/));
  check(
    print.pages.length === PAGES,
    `book binding: the printer's interior PDF — ${PAGES} pages (${print.pages.length})`,
  );
  const coverFile = await download(p, win, /^Couverture \(/);
  const cover = await readPdf(coverFile);
  pdfShot(coverFile, 2, 'binding-stapled-pdf-inside');
  const ok = cover.pages.every(
    b =>
      near(b.trim.w, 2 * TRIM) &&
      near(b.trim.h, TRIM) &&
      near(b.bleed.w, 2 * TRIM + 2 * BLEED) &&
      near(b.bleed.h, TRIM + 2 * BLEED),
  );
  check(
    cover.pages.length === 2 && ok,
    `book binding: the cover PDF — two spreads (outside, inside), ${2 * TRIM} × ${TRIM} mm trimmed, ${BLEED} mm of bleed, no spine (${cover.pages.map(b => `${b.trim.w.toFixed(1)} × ${b.trim.h.toFixed(1)}`).join(', ')})`,
  );
  await chooseOutput(win, 'Livre numérique \\(EPUB\\)');
  const epubFile = await download(p, win, /^Télécharger l’EPUB/);
  const e = await readEpub(epubFile);
  epubSpine(e, PAGES + 2, 'book binding');
  if (e.epubcheck) check(e.epubcheck.length === 0, `book binding: EPUBCheck — no error (${e.epubcheck.join(' | ')})`);
  await chooseOutput(win, 'Télécharger le livre \\(HTML\\)');
  const file = await download(p, win, /^Télécharger le-petit-journal\.html/);
  const m = readHtml(file).manifest;
  check(
    m?.manifestVersion === 2 && m.binding?.kind === 'stapled' && m.binding.finish === 'paper',
    `book binding: the single HTML's manifest says the binding (${JSON.stringify(m?.binding)})`,
  );
  check(
    m.cover === null && m.textures.spine === null && m.textures.pages.length === PAGES + 2,
    `book binding: the manifest of a stapled book — no board, no spine, its ${PAGES + 2} pages`,
  );
  fs.rmSync(file, { force: true });
  await p.page.close();
}

export async function binding(L) {
  await screens(L);
  await exports(L);
}
