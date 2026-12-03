// Alignments and the preview's links in the Texte riche app (openspec: add-richtext-app, « Barre d'outils verticale »,
// « Mise en forme et raccourcis », « Tableaux », « Aperçu »), the steps richtextTables() runs: a line centred from
// « Alignement » (its icon then the centring's), the next one back to the left by Ctrl+Maj+L, a link typed; in the
// table, one cell aligned on the right (not its column), two cells merged one over the other and set « Au milieu »;
// the preview's link opening the chat's menu (no tab); B's reader showing them all. Shots 50a–50d, light and dark.
import { check, shown, until } from '../lib.mjs';
import { both } from './richtext-app.mjs';

const cellAt = (table, r, c) => table.locator('tr').nth(r).locator('td, th').nth(c);
const more = async (f, app, item) => {
  await app.locator('.rt-table-bar').getByRole('button', { name: 'Plus d’options du tableau' }).click();
  await f.locator('[role="menu"] button', { hasText: item }).click();
};
/** The centring icon's drawing (icons-editor.tsx: alignCenter). */
const CENTRE = 'M4 6h16M7 10h10M4 14h16M7 18h10';

/** At the top of an empty sheet: « Bienvenue à la soirée » centred, then a left line with a link. */
export async function alignText(a, app, ed) {
  const f = a.frame;
  await ed.pressSequentially('Bienvenue à la soirée');
  const tool = app.locator('.rt-tools').getByRole('button', { name: 'Alignement', exact: true });
  await tool.click();
  const menu = f.getByRole('menu', { name: 'Alignement' });
  await menu.waitFor();
  check(
    (await menu.locator('button', { hasText: 'Aligner à gauche' }).getAttribute('aria-checked')) === 'true' &&
      (await menu.locator('button', { hasText: 'Centrer' }).locator('kbd').textContent()) === 'Ctrl+Maj+E',
    'richtext align: « Alignement » opens its menu, left checked, each with its shortcut',
  );
  await both(a, '50a-richtext-align-menu');
  await menu.locator('button', { hasText: 'Centrer' }).click();
  const centred = ed.locator('p.align-center', { hasText: 'Bienvenue' });
  check(
    (await until(async () => (await centred.count()) === 1)) &&
      (await until(async () => (await tool.locator('path').first().getAttribute('d')) === CENTRE)),
    'richtext align: « Centrer » centres the line, the tool shows the centring',
  );
  await ed.press('Enter');
  await ed.press('Control+Shift+l');
  await ed.pressSequentially('Les règles : example.org ');
  check(
    (await until(async () => (await ed.locator('a.rt-link', { hasText: 'example.org' }).count()) === 1)) &&
      (await ed.locator('p.align-center').count()) === 1,
    'richtext align: Ctrl+Maj+L puts the next line back to the left; an address typed becomes a link',
  );
  await ed.press('Enter');
}

/** In the table (4 × 4, « 12 » at row 1, column 1): « 12 » on the right, its column not; « Léa » and « Hugo » (rows 1
 *  and 2 of column 0) merged, in the middle of their height (row 1 is tall: its long remark). */
export async function alignCells(a, app, ed, table) {
  const f = a.frame;
  await cellAt(table, 1, 1).click();
  await more(f, app, 'Aligner à droite');
  check(
    (await until(async () => (await cellAt(table, 1, 1).getAttribute('class'))?.includes('align-right'))) &&
      !(await cellAt(table, 2, 1).getAttribute('class'))?.includes('align-right') &&
      !(await cellAt(table, 0, 1).getAttribute('class'))?.includes('align-right'),
    'richtext align: « Aligner à droite » aligns the caret’s cell alone, not its column',
  );
  await cellAt(table, 1, 0).click();
  await cellAt(table, 2, 0).click({ modifiers: ['Shift'] });
  await more(f, app, 'Fusionner les cellules');
  const merged = table.locator('td[rowspan="2"]');
  await until(async () => (await merged.count()) === 1);
  await merged.locator('p', { hasText: 'Hugo' }).click();
  await more(f, app, 'Au milieu');
  check(
    await until(async () => (await merged.getAttribute('class'))?.includes('valign-middle')),
    'richtext align: a merged cell set « Au milieu »',
  );
  await app.locator('.rt-table-bar').getByRole('button', { name: 'Plus d’options du tableau' }).click();
  const item = name => f.locator('[role="menu"] button', { hasText: name });
  check(
    (await item('Au milieu').getAttribute('aria-checked')) === 'true' &&
      (await item('Aligner à gauche').getAttribute('aria-checked')) === 'true',
    'richtext align: « ⋯ » shows the merged cell’s alignments checked (left, middle)',
  );
  await both(a, '50b-richtext-align-cells');
  await a.page.keyboard.press('Escape');
}

/** The preview: the alignments as sent; its link opens the chat's menu, no tab at once. */
export async function previewLink(a, app) {
  const f = a.frame;
  await app.getByRole('button', { name: 'Aperçu' }).click();
  const reader = f.locator('.rt-reader');
  await shown(f, '.rt-reader');
  const tabs = a.page.context().pages().length;
  await reader.locator('a.rt-link', { hasText: 'example.org' }).click();
  const menu = f.locator('.link-menu');
  check(
    (await until(async () => (await menu.count()) === 1)) &&
      /navigateur intégré/.test(await menu.textContent()) &&
      /nouvel onglet/.test(await menu.textContent()) &&
      a.page.context().pages().length === tabs &&
      (await reader.locator('p.align-center', { hasText: 'Bienvenue' }).count()) === 1,
    'richtext align: a link of the preview opens the chat’s link menu, no tab; the line centred',
  );
  await both(a, '50c-richtext-preview-link');
  await a.page.keyboard.press('Escape');
  await until(async () => (await menu.count()) === 0);
  await reader.getByRole('button', { name: 'Continuer à écrire' }).click();
  await until(async () => (await reader.count()) === 0);
}

/** B's reader: the centred line, « 12 » on the right, the merged cell in the middle. */
export async function readAligned(b, read) {
  check(
    (await read.locator('p.align-center', { hasText: 'Bienvenue' }).count()) === 1 &&
      (await read.locator('td.align-right', { hasText: '12' }).count()) === 1 &&
      (await read.locator('td[rowspan="2"].valign-middle', { hasText: 'Hugo' }).count()) === 1,
    'richtext align: B reads the line centred, « 12 » on the right, the merged cell in the middle',
  );
  await both(b, '50d-richtext-align-reader');
}
