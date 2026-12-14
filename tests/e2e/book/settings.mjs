// The Paramètres: the author's name typed (kept at once), copied in the next « Nouveau livre »; the Stockage tab (what
// the books weigh, where, the automatic backup); the window closed.
import { check, shot, until } from '../lib.mjs';
import { newBookWindow, pane } from './setup.mjs';

export async function settings(p) {
  const f = p.frame,
    app = pane(f);
  await app.getByRole('button', { name: 'Paramètres' }).click();
  const win = f.getByRole('dialog', { name: 'Paramètres' });
  await win.waitFor();
  await win.getByRole('textbox', { name: /^Nom d’auteur/ }).fill('Rémi');
  await shot(p.page, '91a-book-settings');
  await win.getByRole('tab', { name: 'Stockage' }).click();
  check(
    await until(async () => (await win.innerText()).includes('Dans ce navigateur')),
    'book: Paramètres › Stockage — « Dans ce navigateur », the books’ weight',
  );
  check(
    (await win.getByRole('switch', { name: /^Sauvegarde automatique/ }).count()) === 1,
    'book: Paramètres › Stockage — the automatic backup’s switch (off)',
  );
  await shot(p.page, '91b-book-storage');
  await win.getByRole('button', { name: 'Fermer', exact: true }).click();
  await win.waitFor({ state: 'detached' });

  const dialog = await newBookWindow(f);
  check(
    (await dialog.getByRole('textbox', { name: /^Auteur/ }).inputValue()) === 'Rémi',
    'book: the author typed in the Paramètres fills « Nouveau livre » (Rémi)',
  );
  await dialog.getByRole('button', { name: 'Annuler' }).click();
  await dialog.waitFor({ state: 'detached' });
}
