// « Dos carré collé » (openspec add-book-app): Léa makes a perfect bound book of 80
// pages — « Nouveau livre » with the third binding, light and dark, 780 and 360 px —, finds it in Livre › Reliure,
// opens its front cover: its « Dos » 5,4 mm wide carries its title; its cover PDF has the spine between the covers
// (2W + 5,4 mm trimmed). Then the stapled book of binding.mjs goes « Dos carré collé » in one click: its 14 pages make
// a 1,4 mm spine, plain, the cover's « Dos » says why; the print report says it is too thin to glue, with its fix
// (back to stapled, one click), and its cover PDF has its thin spine, its inside the garde short of the glue.
import { check, shot, until } from '../lib.mjs';
import { home, near, pdfShot, propsTab, saved, TITLE, TRIM } from './binding.mjs';
import { readPdf } from './files.mjs';
import { chooseOutput, download, openFinish } from './outputs.mjs';
import { EDITOR_LOAD, newBookWindow, pane, panel } from './setup.mjs';

export const THICK = 'Le grand recueil';
const SIZES = [
  { w: 780, h: 620 },
  { w: 360, h: 620 },
];
/** The spine of 80 and of 14 interior pages (0,06 mm a page + 0,6 mm of cover). */
const WIDE_MM = 80 * 0.06 + 0.6,
  THIN_MM = 14 * 0.06 + 0.6;

/** The cover's « Dos » on the front cover's Page tab. */
async function spineOnCover(p, app) {
  await app.locator('.mph-thumb').first().click();
  await until(async () => (await app.locator('.mph-thumb.is-current[data-index="0"]').count()) === 1, 5000);
  const page = await propsTab(app, 'Page');
  await page.getByRole('heading', { name: 'Dos' }).scrollIntoViewIfNeeded();
  return page;
}

/** The thick book `perfect` makes (80 pages, glued), made alone: the seed of a step run without it. */
export async function thickBook(L) {
  const p = await panel(L, { w: 780, h: 620 });
  const app = pane(p.frame);
  await home(p.frame);
  const dialog = await newBookWindow(p.frame);
  await dialog.getByRole('textbox', { name: /^Titre/ }).fill(THICK);
  await dialog
    .getByRole('group', { name: 'Reliure' })
    .getByRole('button', { name: /^Dos carré collé/ })
    .click();
  const pages = dialog.getByRole('spinbutton', { name: 'Pages intérieures' });
  await pages.fill('80');
  await pages.press('Enter');
  await dialog.getByRole('button', { name: 'Créer', exact: true }).click();
  await app.locator('.mph-studio .draw-editor').waitFor({ timeout: EDITOR_LOAD });
  await saved(app);
  await p.page.close();
}

/** The thick book made once (light, 780 px), its windows and its cover at each size and colour. */
async function thick(L) {
  for (const colors of ['light', 'dark'])
    for (const { w, h } of SIZES) {
      const p = await panel(L, { w, h, colors });
      const f = p.frame,
        app = pane(f);
      const name = what => `perfect-${what}-${colors}-${w}`;
      await home(f);
      const made = (await app.locator('.mph-book-title', { hasText: THICK }).count()) > 0;
      const dialog = await newBookWindow(f);
      await dialog.getByRole('textbox', { name: /^Titre/ }).fill(THICK);
      await dialog
        .getByRole('group', { name: 'Reliure' })
        .getByRole('button', { name: /^Dos carré collé/ })
        .click();
      const pages = dialog.getByRole('spinbutton', { name: 'Pages intérieures' });
      await pages.fill('80');
      await pages.press('Enter');
      await shot(p.page, name('newbook'));
      if (made) {
        await dialog.getByRole('button', { name: 'Annuler' }).click();
        await app.locator('.mph-book-open', { hasText: THICK }).first().click();
      } else await dialog.getByRole('button', { name: 'Créer', exact: true }).click();
      await app.locator('.mph-studio .draw-editor').waitFor({ timeout: EDITOR_LOAD });
      const props = await propsTab(app);
      check(
        /Dos carré collé/.test(await props.innerText()),
        `book perfect: Livre › Reliure says « Dos carré collé » (${w} px, ${colors})`,
      );
      await shot(p.page, name('settings'));
      await p.page.keyboard.press('Escape');
      const cover = await spineOnCover(p, app);
      const text = await cover.innerText();
      check(
        /5,4 mm pour 80 pages/.test(text) && !/Dos trop fin/.test(text),
        `book perfect: the cover's « Dos » — 5,4 mm for 80 pages, its title on it (${w} px, ${colors})`,
      );
      await shot(p.page, name('cover-wide'));
      await p.page.close();
    }
}

/** The thick book's cover PDF: back, spine, front in one spread. */
async function thickCover(L) {
  const p = await panel(L, { w: 780, h: 720 });
  await home(p.frame);
  const win = await openFinish(p.frame, THICK);
  await win.getByRole('button', { name: 'Suivant' }).click();
  await chooseOutput(win, 'PDF');
  await win.getByRole('button', { name: 'Imprimeur', exact: true }).click();
  const file = await download(p, win, /^Couverture \(/);
  const cover = await readPdf(file);
  check(
    cover.pages.length === 2 && cover.pages.every(b => near(b.trim.w, 2 * TRIM + WIDE_MM) && near(b.trim.h, TRIM)),
    `book perfect: the cover PDF — two spreads ${2 * TRIM} + ${WIDE_MM.toFixed(1)} mm wide (${cover.pages.map(b => b.trim.w.toFixed(2)).join(', ')})`,
  );
  pdfShot(file, 1, 'perfect-pdf-cover-outside-wide');
  await p.page.close();
}

/** The stapled book bound « Dos carré collé » in one click, then back by the print report's fix. */
async function thin(L) {
  for (const colors of ['light', 'dark'])
    for (const { w, h } of SIZES) {
      const p = await panel(L, { w, h, colors });
      const app = pane(p.frame);
      await home(p.frame);
      await app.locator('.mph-book-open', { hasText: TITLE }).first().click();
      await app.locator('.mph-studio .draw-editor').waitFor({ timeout: EDITOR_LOAD });
      const props = await propsTab(app);
      const perfect = props.getByRole('group', { name: 'Reliure' }).getByRole('button', { name: /^Dos carré collé/ });
      if ((await perfect.getAttribute('aria-pressed')) !== 'true') await perfect.click();
      check(
        await until(async () => (await perfect.getAttribute('aria-pressed')) === 'true', 5000),
        `book perfect: the stapled book goes « Dos carré collé » in one click (${w} px, ${colors})`,
      );
      check(await saved(app), `book perfect: the binding written (${w} px, ${colors})`);
      await p.page.keyboard.press('Escape');
      const cover = await spineOnCover(p, app);
      check(
        await until(
          async () =>
            /Dos trop fin pour du texte : 1,4 mm, il faut au moins 5 mm \(≈ 74 pages\)/.test(await cover.innerText()),
          5000,
        ),
        `book perfect: its « Dos » of ${THIN_MM.toFixed(1)} mm plain, and why (${w} px, ${colors})`,
      );
      await shot(p.page, `perfect-cover-thin-${colors}-${w}`);
      await p.page.close();
    }
}

/** The thin book's print report and cover PDF; its fix back to stapled. */
async function thinPrint(L) {
  const p = await panel(L, { w: 780, h: 720 });
  await home(p.frame);
  const win = await openFinish(p.frame, TITLE);
  await win.getByRole('button', { name: 'Suivant' }).click();
  await chooseOutput(win, 'PDF');
  await win.getByRole('button', { name: 'Imprimeur', exact: true }).click();
  const report = win.getByRole('region', { name: 'Rapport d’impression' });
  check(
    await until(async () => /Moins de 32 pages intérieures/.test(await report.innerText()), 10000),
    'book perfect: the print report says a spine too thin to glue (printing only)',
  );
  await shot(p.page, 'perfect-print-check-light-780');
  const file = await download(p, win, /^Couverture \(/);
  const cover = await readPdf(file);
  check(
    cover.pages.length === 2 && cover.pages.every(b => near(b.trim.w, 2 * TRIM + THIN_MM)),
    `book perfect: the thin book's cover PDF — its spine of ${THIN_MM.toFixed(2)} mm between the covers`,
  );
  pdfShot(file, 1, 'perfect-pdf-cover-outside-thin');
  pdfShot(file, 2, 'perfect-pdf-inside-perfectbound');
  await report.getByRole('button', { name: 'Passer en non relié (agrafé)' }).click();
  check(
    await until(async () => /il manque 2 pages intérieures/.test(await report.innerText()), 10000),
    'book perfect: back to stapled in one click — the report says the × 4 again',
  );
  // written before the panel closes: the next steps take it stapled
  check(await saved(pane(p.frame)), 'book perfect: back to stapled — written (« Enregistré »)');
  await p.page.close();
}

export async function perfect(L) {
  await thick(L);
  await thickCover(L);
  await thin(L);
  await thinPrint(L);
}
