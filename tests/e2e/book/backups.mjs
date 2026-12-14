// The automatic backup (the « downloads » permission given in the test profile: the browser's prompt can't be clicked
// headless): turned on in Paramètres › Stockage, a new book closed writes its `.mph` over
// `Téléchargements/Ma Petite Histoire/` and dates its backup (« Dernières sauvegardes »); the home says it; « Tout
// sauvegarder maintenant » dates them all. And the extension built: `unlimitedStorage`, `downloads` optional.
import fs from 'node:fs';
import path from 'node:path';
import { check, ROOT, until } from '../lib.mjs';
import { back, create, newBookWindow, openBook, pane, panel, toastSays } from './setup.mjs';

export function manifest() {
  const mf = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/extension/dist/extension/manifest.json'), 'utf8'));
  check(
    mf.permissions.includes('unlimitedStorage') &&
      mf.optional_permissions.includes('downloads') &&
      !mf.permissions.includes('downloads'),
    'book: the extension built — unlimitedStorage, downloads optional',
  );
}

const settings = async f => {
  await pane(f).getByRole('button', { name: 'Paramètres' }).click();
  const win = f.getByRole('dialog', { name: 'Paramètres' });
  await win.getByRole('tab', { name: 'Stockage' }).click();
  return win;
};

export async function autoBackup(L) {
  const p = await panel(L, { w: 780, h: 620 });
  const f = p.frame;
  await openBook(f);
  let win = await settings(f);
  const toggle = win.getByRole('switch', { name: /^Sauvegarde automatique/ });
  await toggle.click();
  check(
    await until(async () => (await toggle.getAttribute('aria-checked')) === 'true'),
    'book: the automatic backup turned on (the permission given)',
  );
  await win.getByRole('button', { name: 'Fermer', exact: true }).click();
  await win.waitFor({ state: 'detached' });
  check(
    (await pane(f).locator('.mph-where').innerText()).includes('sauvegarde automatique'),
    'book: the home says « sauvegarde automatique »',
  );
  const title = 'Sauvé tout seul';
  await create(f, await newBookWindow(f), title, 'Carré');
  await back(f, title);
  win = await settings(f);
  const line = win.getByRole('list', { name: 'Dernières sauvegardes' }).locator('li', { hasText: title });
  check(
    await until(
      async () => /sauvegardé/.test(await line.innerText()) && !(await line.innerText()).includes('jamais'),
      10000,
    ),
    `book: the new book closed — its .mph written by the automatic backup, its backup dated (${await line.innerText()})`,
  );
  await win.getByRole('button', { name: 'Tout sauvegarder maintenant (.mph)' }).click();
  check(
    await toastSays(f, 'Les 4 livres sont sauvegardés.'),
    'book: « Tout sauvegarder maintenant (.mph) » — « Les 4 livres sont sauvegardés. »',
  );
  check(
    await until(
      async () => !(await win.getByRole('list', { name: 'Dernières sauvegardes' }).innerText()).includes('jamais'),
    ),
    'book: every book has its backup dated',
  );
  await win.getByRole('button', { name: 'Fermer', exact: true }).click();
  await p.page.close();
}
