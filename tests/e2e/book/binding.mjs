// The binding (openspec add-book-app, round r2; spec D-17, F-040b, F-069c, F-193b): Léa makes a « Non relié » book —
// « Nouveau livre » with the binding and the finish, light and dark, 780 and 360 px —, finds it in Livre › Reliure
// (no « Tranche », « Intérieur de la couverture »), opens its front cover (a page's marks), then exports it: the
// printer's interior pages, the cover PDF in two spreads without a spine (2W × H trimmed, 3 mm of bleed), and the
// single HTML whose manifest says the binding, with neither board nor spine.
import fs from 'node:fs';
import { check, shot, until } from '../lib.mjs';
import { readHtml, readPdf } from './files.mjs';
import { chooseOutput, download, openFinish } from './outputs.mjs';
import { newBookWindow, openBook, pane, panel } from './setup.mjs';

const TITLE = 'Le petit journal';
const SIZES = [
  { w: 780, h: 620 },
  { w: 360, h: 620 },
];
/** The square book's finished size and the bleed (mm). */
const TRIM = 216,
  BLEED = 3;
const near = (a, b) => Math.abs(a - b) < 0.05;

/** The app on its home (the studio of the book left open: « Retour »). */
async function home(f) {
  await openBook(f);
  const app = pane(f);
  if (await app.locator('.mph-studio').count()) await app.getByRole('button', { name: 'Retour' }).click();
  await app.locator('.mph-home').waitFor({ timeout: 10000 });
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

/** The properties' Livre tab, from the drawer when the panel has no column for them. */
async function bookTab(app) {
  const open = app.getByRole('button', { name: 'Propriétés' });
  if (await open.count()) await open.click();
  await app.getByRole('tab', { name: 'Livre' }).click();
  return app.locator('.mph-props.is-open, .mph-props.is-column').first();
}

/** The windows and the properties at each size and colour; the book made once (light, 780 px). */
async function screens(L) {
  for (const colors of ['light', 'dark'])
    for (const { w, h } of SIZES) {
      const p = await panel(L, { w, h, colors });
      const f = p.frame,
        app = pane(f);
      const name = what => `R2-04-${what}-${colors}-${w}`;
      await home(f);
      const made = (await app.locator('.mph-book-title', { hasText: TITLE }).count()) > 0;
      const dialog = await softWindow(f);
      await shot(p.page, name('newbook'));
      if (made) await dialog.getByRole('button', { name: 'Annuler' }).click();
      else {
        check(
          (await dialog.getByRole('spinbutton', { name: 'Pages intérieures' }).inputValue()) === '12',
          'book binding: « Non relié » keeps 12 interior pages (a multiple of 4)',
        );
        await dialog.getByRole('button', { name: 'Créer', exact: true }).click();
        await app.locator('.mph-studio .mph-editor-pane').waitFor({ timeout: 15000 });
      }
      if (made) await app.locator('.mph-book-open', { hasText: TITLE }).first().click();
      await app.locator('.mph-studio .draw-editor').waitFor({ timeout: 20000 });
      const props = await bookTab(app);
      const text = await props.innerText();
      check(
        /Non relié/.test(text) && /Intérieur de la couverture/.test(text) && !/Tranche/.test(text),
        `book binding: Livre › Reliure says « Non relié », the endpapers are the cover's inside, no spine (${w} px, ${colors})`,
      );
      await shot(p.page, name('settings'));
      await p.page.keyboard.press('Escape');
      await app.locator('.mph-thumb').first().click();
      check(
        await until(async () => (await app.locator('.mph-thumb.is-current[data-index="0"]').count()) === 1, 5000),
        `book binding: the front cover open, edited like a page (${w} px, ${colors})`,
      );
      await shot(p.page, name('cover'));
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
  const print = await readPdf(await download(p, win, /^Pages intérieures/));
  check(print.pages.length === 12, `book binding: the printer's interior PDF — 12 pages (${print.pages.length})`);
  await shot(p.page, 'R2-04-pdf-print-light-780');
  const cover = await readPdf(await download(p, win, /^Couverture \(/));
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
  await chooseOutput(win, 'Télécharger le livre \\(HTML\\)');
  const file = await download(p, win, /^Télécharger le-petit-journal\.html/);
  const m = readHtml(file).manifest;
  check(
    m?.manifestVersion === 2 && m.binding?.kind === 'softcover' && m.binding.finish === 'paper',
    `book binding: the single HTML's manifest says the binding (${JSON.stringify(m?.binding)})`,
  );
  check(
    m.cover === null && m.textures.spine === null && m.textures.pages.length === 14,
    'book binding: the manifest of a soft book — no board, no spine, its 14 pages',
  );
  fs.rmSync(file, { force: true });
  await p.page.close();
}

export async function binding(L) {
  await screens(L);
  await exports(L);
}
