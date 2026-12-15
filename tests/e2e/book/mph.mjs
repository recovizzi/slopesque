// The `.mph` round trip: a book downloaded from its card's menu (a ZIP named after its files, its book.json in it),
// imported back through « Nouveau livre ▾ › Importer un projet .mph… » (a second book, same title, « est arrivé »);
// a file that is no `.mph` refused with its sentence; the copy deleted (asked first).
import fs from 'node:fs';
import { check, until } from '../lib.mjs';
import { cardAction, cards, closeToast, pane, titles, toastSays } from './setup.mjs';
import { BOOKS } from './home.mjs';

/** A file chosen through « Nouveau livre ▾ › Importer un projet .mph… ». */
export async function importFile(p, file) {
  const f = p.frame,
    app = pane(f);
  await app.getByRole('button', { name: /^Nouveau livre/ }).click();
  const [chooser] = await Promise.all([
    p.page.waitForEvent('filechooser'),
    f.getByRole('menuitem', { name: 'Importer un projet .mph…' }).click(),
  ]);
  await chooser.setFiles(file);
}

export async function mphRoundTrip(p) {
  const f = p.frame;
  const done = p.page.waitForEvent('download', { timeout: 15000 });
  await cardAction(f, BOOKS[0], 'Télécharger le projet (.mph)');
  const d = await done;
  const bytes = fs.readFileSync(await d.path());
  check(
    d.suggestedFilename() === 'le-chat-qui-dort.mph' &&
      bytes.subarray(0, 2).toString() === 'PK' &&
      bytes.includes(Buffer.from('book.json')) &&
      bytes.includes(Buffer.from('pages/')),
    `book: « Télécharger le projet (.mph) » — le-chat-qui-dort.mph, a ZIP with its book.json and its pages (got ${d.suggestedFilename()})`,
  );

  await importFile(p, { name: 'le-chat-qui-dort.mph', mimeType: 'application/zip', buffer: bytes });
  check(
    (await toastSays(f, `« ${BOOKS[0]} » est arrivé.`)) &&
      (await until(async () => (await titles(f)).filter(t => t === BOOKS[0]).length === 2, 10000)),
    'book: the .mph imported — « Le chat qui dort » est arrivé, a second book of that title',
  );

  await importFile(p, { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('pas un livre') });
  check(
    await toastSays(f, 'Ce fichier n’est pas un projet Ma Petite Histoire (.mph).'),
    'book: a .txt imported — « Ce fichier n’est pas un projet Ma Petite Histoire (.mph). »',
  );
  await closeToast(f, 'Ce fichier n’est pas un projet Ma Petite Histoire (.mph).');
  await importFile(p, { name: 'abime.mph', mimeType: 'application/zip', buffer: Buffer.from('pas un zip') });
  check(
    await toastSays(f, 'Ce fichier n’est pas un projet Ma Petite Histoire (.mph).'),
    'book: a .mph that is no ZIP — refused with the same sentence, no book added',
  );
  check((await cards(f).count()) === 4, 'book: four books (the copy, nothing from the refused files)');

  await cardAction(f, BOOKS[0], 'Supprimer…');
  const confirm = f.getByRole('alertdialog').or(f.getByRole('dialog', { name: /Supprimer ce livre/ }));
  check(
    (await confirm.innerText()).includes('pas de corbeille'),
    'book: « Supprimer… » asks first — « C’est définitif : pas de corbeille. »',
  );
  await confirm.getByRole('button', { name: 'Supprimer', exact: true }).click();
  check(await until(async () => (await cards(f).count()) === 3), 'book: the copy deleted — three books');
}
