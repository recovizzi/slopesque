// Tables in the Texte riche app (openspec: add-richtext-app, « Tableaux »). A (Léa) opens « Tableau » in the tools:
// « Nouveau tableau » (the grid follows the pointer, 3 × 3 with its header row by default), « Créer le tableau »; she
// fills it (Tab to the next cell), adds a row and a column with the « + » bands, aims at « Supprimer la ligne » (the
// row tinted), merges two cells (Maj+clic, « ⋯ », « Fusionner les cellules »), pastes a 10-column table (cut to 8, a
// word says so, then undone), sends; with its alignments (richtext-align.mjs: a line centred, a cell on the right, a
// merged cell in the middle, the preview's link through the chat's menu). B (Hugo) sees the card (« · 1 tableau »,
// the table's beginning) and reads it whole (the merged cell over two columns); at 360 px the table scrolls sideways
// in its frame, the page never does; A's bar at 360 px: « Ligne ▾ », « Colonne ▾ ». Light and dark. Run after
// richtextApp() (the app closed).
import { check, shown, until } from '../lib.mjs';
import { alignCells, alignText, linkMenuAt, previewLink, readAligned } from './richtext-align.mjs';
import { both, launch, pane, toast } from './richtext-app.mjs';

const LONG = 'Une remarque assez longue pour élargir sa colonne au-delà du panneau';
/** A table pasted as a spreadsheet or a web page gives it (HTML). */
const pasteTable = (f, cols, rows) =>
  f.locator('.rt-editor').evaluate(
    (el, [cols, rows]) => {
      const tr = r => `<tr>${Array.from({ length: cols }, (_, c) => `<td>${r}·${c}</td>`).join('')}</tr>`;
      const data = new DataTransfer();
      data.setData('text/html', `<table>${Array.from({ length: rows }, (_, r) => tr(r)).join('')}</table>`);
      data.setData('text/plain', 'x');
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    },
    [cols, rows],
  );
/** The cell of `table` at row `r`, column `c` (from 0). */
const cellAt = (table, r, c) => table.locator('tr').nth(r).locator('td, th').nth(c);

export async function richtextTables({ A, B, a, b }) {
  const f = a.frame,
    app = pane(f),
    ed = app.locator('.rt-editor');
  await launch(f);
  await app.getByPlaceholder('Titre (facultatif)').fill('Scores de la soirée');
  await ed.click();
  await alignText(a, app, ed);
  await ed.pressSequentially('Les scores :');
  await ed.press('Enter');

  // ---- « Nouveau tableau »
  await app.locator('.rt-tools').getByRole('button', { name: 'Tableau', exact: true }).click();
  const pick = f.getByRole('dialog', { name: 'Nouveau tableau' });
  await pick.waitFor();
  check(
    /3 × 3 · 3 colonnes, 3 lignes/.test(await pick.locator('.rt-pick-size').textContent()) &&
      (await pick.getByRole('checkbox', { name: 'Première ligne d’en-tête' }).isChecked()) &&
      (await pick.locator('.rt-pick-cell.on').count()) === 9,
    'richtext tables: « Nouveau tableau », 3 × 3 with its header row by default',
  );
  await pick.getByRole('button', { name: '5 × 4', exact: true }).hover();
  check(
    await until(async () => /5 × 4 · 5 colonnes, 4 lignes/.test(await pick.locator('.rt-pick-size').textContent())),
    'richtext tables: the grid follows the pointer',
  );
  await both(a, '49a-richtext-table-pick');
  await pick.getByRole('button', { name: 'Colonnes : une de moins' }).click();
  await pick.getByRole('button', { name: 'Colonnes : une de moins' }).click();
  await pick.getByRole('button', { name: 'Lignes : une de moins' }).click();
  await pick.getByRole('button', { name: 'Créer le tableau' }).click();
  const table = ed.locator('table.rt-table');
  check(
    (await until(async () => (await table.locator('tr').count()) === 3)) &&
      (await table.locator('tr').first().locator('th').count()) === 3 &&
      (await app.locator('.rt-table-bar').count()) === 1,
    'richtext tables: « Créer le tableau » makes a 3 × 3 table, its first row headers, its bar shown',
  );
  for (const [i, t] of ['Joueur', 'Points', 'Remarque', 'Léa', '12', LONG, 'Hugo', '9', 'Bien joué'].entries()) {
    if (i) await ed.press('Tab');
    await ed.pressSequentially(t);
  }

  // ---- a row, a column, the row a delete would take
  await app.locator('.rt-table-add.is-row').click();
  await until(async () => (await table.locator('tr').count()) === 4);
  await app.locator('.rt-table-add.is-col').click();
  check(
    (await until(async () => (await table.locator('tr').first().locator('th').count()) === 4)) &&
      (await table.locator('tr').count()) === 4,
    'richtext tables: the « + » bands add a row at the bottom and a column at the right end',
  );
  await cellAt(table, 3, 0).click();
  await ed.pressSequentially('Zoé');
  await app.locator('.rt-table-bar').getByRole('button', { name: 'Supprimer la ligne' }).hover();
  check(
    await until(async () => (await cellAt(table, 3, 0).getAttribute('class'))?.includes('rt-doomed')),
    'richtext tables: aiming at « Supprimer la ligne » tints the row',
  );
  await both(a, '49b-richtext-table-bar');
  await ed.hover();

  // ---- two cells merged
  await cellAt(table, 3, 0).click();
  await cellAt(table, 3, 1).click({ modifiers: ['Shift'] });
  await app.locator('.rt-table-bar').getByRole('button', { name: 'Plus d’options du tableau' }).click();
  await f.getByRole('menuitem', { name: 'Fusionner les cellules' }).click();
  check(
    await until(async () => (await table.locator('td[colspan="2"]').count()) === 1),
    'richtext tables: two cells selected (Maj+clic) merge from « ⋯ »',
  );
  await alignCells(a, app, ed, table);
  await ed.press('Control+Home'); // the bar, over the line above the table, goes with the caret
  await both(a, '49c-richtext-table-editor');

  // ---- a table too big pasted: cut to 8 columns, then undone
  await ed.press('End');
  await pasteTable(f, 10, 2);
  check(
    (await toast(f, 'Tableau coupé à 8 colonnes et 40 lignes.')) &&
      (await until(async () => (await ed.locator('table.rt-table').count()) === 2)) &&
      (await ed.locator('table.rt-table').nth(0).locator('tr').first().locator('td, th').count()) === 8,
    'richtext tables: a 10-column table pasted is cut to 8, a word says so',
  );
  await ed.press('Control+z');
  await until(async () => (await ed.locator('table.rt-table').count()) === 1);
  await previewLink(a, app);

  // ---- sent, read by B
  await app.getByRole('button', { name: 'Envoyer dans le chat' }).click();
  check(await toast(f, 'Document envoyé dans le chat'), 'richtext tables: sent');
  const card = b.frame.locator('.msg.has-doc').last();
  check(
    (await until(async () => (await card.locator('.rt-card-title').textContent()) === 'Scores de la soirée', 10000)) &&
      /· 1 tableau$/.test(await card.locator('.rt-card-meta').textContent()) &&
      (await card.locator('.rt-card-text table.rt-table th', { hasText: 'Joueur' }).count()) === 1,
    'richtext tables: B’s card counts the table and shows its beginning',
  );
  await card.scrollIntoViewIfNeeded();
  await both(b, '49d-richtext-table-card');
  await linkMenuAt(b, card.locator('a.rt-link', { hasText: 'example.org' }), 'the card');
  await linkMenuAt(b, b.frame.locator('.msg:not(.has-doc) a', { hasText: 'example.com/regles' }).first(), 'the chat');
  await card.getByRole('button', { name: 'Lire en entier' }).click();
  const read = b.frame.locator('.rt-reader');
  await shown(b.frame, '.rt-reader');
  check(
    (await read.locator('table.rt-table td[colspan="2"]', { hasText: 'Zoé' }).count()) === 1 &&
      (await read.locator('table.rt-table tr').count()) === 4,
    'richtext tables: B reads the table whole, the merged cell over two columns',
  );
  await readAligned(b, read);
  await both(b, '49e-richtext-table-reader');
  await read.getByRole('button', { name: 'Fermer' }).click();
  await until(async () => (await read.count()) === 0);

  // ---- 360 px: B's reader scrolls the table sideways in its frame; A's bar has « Ligne ▾ », « Colonne ▾ »
  const small = await B.open({ w: 360, h: 620 });
  await small.frame.locator('.msg.has-doc').last().getByRole('button', { name: 'Lire en entier' }).click();
  await shown(small.frame, '.rt-reader');
  const sideways = () =>
    small.frame.evaluate(() => {
      const t = document.querySelector('.rt-reader table.rt-table');
      let box = t?.parentElement;
      while (box && box.scrollWidth <= box.clientWidth + 1) box = box.parentElement;
      return {
        scrolls: !!box?.closest('.rt-table-frame'),
        page: document.documentElement.scrollWidth <= innerWidth,
      };
    });
  const s = await sideways();
  check(s.scrolls && s.page, 'richtext tables: at 360 px the table scrolls sideways in its frame, the page does not');
  await both(small, '49f-richtext-table-360');
  await small.page.close();
  await b.page.bringToFront();
  const narrowA = await A.open({ w: 360, h: 620 });
  const n = pane(narrowA.frame);
  await n.locator('.rt-app').waitFor({ timeout: 15000 });
  await n.locator('.rt-editor').click();
  await n.locator('.rt-tools').getByRole('button', { name: 'Tableau', exact: true }).click();
  await narrowA.frame
    .getByRole('dialog', { name: 'Nouveau tableau' })
    .getByRole('button', { name: 'Créer le tableau' })
    .click();
  const bar = n.locator('.rt-table-bar');
  check(
    (await until(async () => (await bar.count()) === 1)) &&
      (await bar.getByRole('button', { name: 'Ligne ▾' }).count()) === 1 &&
      (await bar.getByRole('button', { name: 'Colonne ▾' }).count()) === 1 &&
      (await narrowA.frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth)),
    'richtext tables: at 360 px the bar has « Ligne ▾ » and « Colonne ▾ », the page fits',
  );
  await both(narrowA, '49g-richtext-table-bar-360');
  await narrowA.page.close();
  await a.page.bringToFront();

  // left as found: the app closed, the Salon shown
  await f.locator('.app-rail').getByRole('button', { name: 'Fermer Texte riche' }).click();
  const confirm = f.locator('.modal.apps-confirm');
  if (await until(async () => (await confirm.count()) === 1, 3000))
    await confirm.getByRole('button', { name: 'Fermer', exact: true }).click();
  await until(async () => (await pane(f).count()) === 0);
}
