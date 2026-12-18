// The home, from nothing: the empty state, the first book made (its title asked for, its format chosen, the studio's
// frame shown with its pages), « Retour »; two more books; the search (« / » and Ctrl+F put the caret there), the
// filters and their chips, « Aucun livre ne correspond. » and « Effacer les filtres ».
import { check, shot, until } from '../lib.mjs';
import { back, cards, create, makeBook, newBookWindow, openBook, pane, titles } from './setup.mjs';

export const BOOKS = ['Le chat qui dort', 'Voyage en mer', 'La lune rousse'];

/** The three books `firstBooks` makes, in `p`'s panel (the app open on its home), made alone: the seed of a step run
 *  without it. */
export async function threeBooks(p) {
  for (const [i, format] of ['Carré', 'Paysage', 'Portrait'].entries()) await makeBook(p.frame, BOOKS[i], format);
}

export async function firstBooks(p) {
  const f = p.frame,
    app = pane(f);
  await openBook(f);
  await p.page.mouse.move(5, 5); // the rail's tooltip gone
  check(
    await until(
      async () => (await app.getByText('Pas encore de livre. Un titre, un format, et c’est parti.').count()) === 1,
    ),
    'book: the home, empty — « Pas encore de livre », « Créer mon premier livre »',
  );
  check(
    (await app.getByRole('button', { name: 'Importer un projet .mph' }).count()) === 1 &&
      (await app.locator('.mph-where').innerText()).includes('Dans ce navigateur · 0 livre'),
    'book: the empty home offers the import, and says « Dans ce navigateur · 0 livre » (OPFS)',
  );
  await shot(p.page, '90a-book-empty');

  const dialog = await newBookWindow(f);
  await dialog.getByRole('button', { name: 'Créer', exact: true }).click();
  check(
    await until(async () => (await dialog.getByText('Donne un titre à ton livre.').count()) === 1),
    'book: « Créer » without a title — « Donne un titre à ton livre. », the window stays',
  );
  await dialog.getByRole('textbox', { name: /^Titre/ }).fill(BOOKS[0]);
  check(
    (await dialog.getByRole('textbox', { name: /^Nom des fichiers/ }).inputValue()) === 'le-chat-qui-dort' &&
      (await dialog.locator('.mph-new-line').innerText()).includes('Carré · 21,6 × 21,6 cm · 12 pages + couverture'),
    'book: the files’ name follows the title (le-chat-qui-dort); Carré, 12 pages by default',
  );
  await shot(p.page, '90b-book-new');
  await create(f, dialog, BOOKS[0], 'Carré');
  check(
    (await until(async () => /Page 1\s*\/\s*12/.test(await app.locator('.mph-page-nav-label').innerText()), 15000)) &&
      (await app.locator('.mph-studio .app-frame-name').innerText()).includes(BOOKS[0]),
    'book: « Créer » opens the book on its first page — its title, « Page 1 / 12 » (12 pages and the covers)',
  );
  await shot(p.page, '90c-book-studio');
  check(await back(f, BOOKS[0]), 'book: « Retour » — the home, the book’s card on it');

  await makeBook(f, BOOKS[1], 'Paysage');
  await makeBook(f, BOOKS[2], 'Portrait');
  check(
    (await cards(f).count()) === 3 && (await app.locator('.mph-where').innerText()).includes('3 livres'),
    'book: three books on the home, « 3 livres »',
  );
  await shot(p.page, '90d-book-home');

  // the search: « / », then Ctrl+F, put the caret in it
  const search = app.getByRole('searchbox');
  await app.locator('.mph-where').click();
  await f.locator('body').press('/');
  check(
    await until(() => search.evaluate(e => e === document.activeElement)),
    'book: « / » puts the caret in the search',
  );
  await search.fill('lune');
  check(await until(async () => (await titles(f)).join('|') === BOOKS[2]), 'book: « lune » — only « La lune rousse »');
  await search.fill('');
  await app.locator('.mph-where').click();
  await f.locator('body').press('Control+f');
  check(
    await until(() => search.evaluate(e => e === document.activeElement)),
    'book: Ctrl+F puts the caret in the search (the browser’s own search not opened)',
  );
  await search.fill('zèbre');
  check(
    await until(async () => (await app.getByText('Aucun livre ne correspond.').count()) === 1),
    'book: « zèbre » — « Aucun livre ne correspond. »',
  );
  await app.getByRole('button', { name: 'Effacer les filtres' }).click();
  check(
    await until(async () => (await cards(f).count()) === 3),
    'book: « Effacer les filtres » — the three books back',
  );

  // a filter: Paysage, its chip, removed
  await app.getByRole('button', { name: /^Filtres/ }).click();
  await f.getByRole('group', { name: 'Format' }).getByRole('menuitemradio', { name: 'Paysage' }).click();
  if (await f.getByRole('menu').count()) await p.page.keyboard.press('Escape');
  const chips = app.getByRole('list', { name: 'Filtres actifs' });
  check(
    (await until(async () => (await titles(f)).join('|') === BOOKS[1])) &&
      (await chips.innerText()).includes('Paysage'),
    'book: « Filtres › Format › Paysage » — only « Voyage en mer », the chip « Paysage »',
  );
  await shot(p.page, '90e-book-filtered');
  await chips.getByRole('button', { name: /^Retirer le filtre/ }).click();
  check(await until(async () => (await cards(f).count()) === 3), 'book: the chip removed — the three books back');
}
