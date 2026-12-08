// The Stickers et emoji app's deletions (openspec: add-stickers-app), right after stickers-app.mjs: B (Hugo) deletes
// :pfiou: — the confirmation always, « pour tout le salon » (Léa added it); A's old message shows the text `:pfiou:`,
// the line « Hugo a supprimé l'emoji :pfiou: » keeps the name as text —, then the sticker Léa sent: « Sticker plus
// disponible » in its message. At 360 px (B, a second panel): the grid, a sheet, a confirmation. Both close the app.
import { check, shot, until } from '../lib.mjs';
import { scheme } from '../page.mjs';

const rail = frame => frame.locator('.app-rail');
const pane = frame => frame.locator('.app-pane[data-app="stickers"]');
async function both(p, name) {
  await shot(p.page, name);
  await scheme(p, 'dark');
  await shot(p.page, `${name}-dark`);
  await scheme(p, 'light');
}
async function closeApp(frame) {
  await rail(frame).getByRole('button', { name: 'Fermer Stickers et emoji' }).click();
  await frame.getByRole('alertdialog').getByRole('button', { name: 'Fermer', exact: true }).click();
  await until(async () => (await pane(frame).count()) === 0);
}

export async function removals({ B, a, b }) {
  const f = a.frame,
    g = b.frame,
    libB = pane(g),
    dialog = g.getByRole('alertdialog');

  // ---- the emoji: back to text in the old messages
  const sheet = libB.locator('[data-sheet="emoji"]');
  await sheet.getByRole('button', { name: 'Supprimer' }).click();
  check(
    (await until(async () => (await dialog.count()) === 1)) &&
      (await dialog.textContent()).includes('Supprimer l’emoji :pfiou: ?') &&
      (await dialog.textContent()).includes('il redeviendra le texte :pfiou:.') &&
      (await dialog.getByRole('button', { name: 'Supprimer pour tout le salon' }).count()) === 1,
    'delete an emoji: always asked, Léa’s: « Supprimer pour tout le salon », back to text in the old messages',
  );
  await both(b, '46g-delete-emoji-confirm');
  await dialog.getByRole('button', { name: 'Supprimer pour tout le salon' }).click();
  const old = f.locator('.msg', { hasText: 'trop' }).last().locator('.msg-body'),
    line = f.locator('.msg.sys', { hasText: 'Hugo a supprimé' }).last();
  check(
    await until(
      async () => (await old.locator('img').count()) === 0 && (await old.textContent()).includes('trop :pfiou: !'),
      8000,
    ),
    'delete an emoji: A’s old message shows the text `:pfiou:`',
  );
  check(
    (await until(async () => (await sheet.count()) === 0)) &&
      (await libB.locator('[data-emoji="pfiou"]').count()) === 0,
    'delete an emoji: B back on the grid, without it',
  );
  check(
    (await until(async () => (await line.count()) === 1, 8000)) &&
      (await line.textContent()).includes("Hugo a supprimé l'emoji :pfiou:") &&
      (await line.locator('img').count()) === 0,
    'delete an emoji: « Hugo a supprimé l’emoji :pfiou: », the name as text',
  );

  // ---- the sticker Léa added and sent: « Sticker plus disponible » in its message
  await libB.getByRole('tab', { name: /^Stickers/ }).click();
  const gone = f.locator('.msg', { hasText: 'Sticker plus disponible' }),
    gone0 = await gone.count();
  await libB.locator('.lib-grid .image-grid-item').first().click();
  const stickerSheet = libB.locator('[data-sheet="sticker"]');
  check(
    (await until(async () => (await stickerSheet.count()) === 1)) &&
      (await stickerSheet.textContent()).includes('320 × 220') &&
      (await stickerSheet.textContent()).includes('Ajouté par Léa le'),
    'delete a sticker: its sheet (320 × 220, « Ajouté par Léa »), the newest first',
  );
  await stickerSheet.getByRole('button', { name: 'Supprimer' }).click();
  check(
    (await until(async () => (await dialog.count()) === 1)) &&
      (await dialog.textContent()).includes('Ce sticker a été ajouté par Léa, pas par toi.'),
    'delete a sticker: Léa’s — said in the confirmation',
  );
  await dialog.getByRole('button', { name: 'Supprimer pour tout le salon' }).click();
  check(
    await until(async () => (await gone.count()) === gone0 + 1, 8000),
    'delete a sticker: « Sticker plus disponible » in the message that sent it, for A',
  );
  await shot(a.page, '46h-sticker-gone');

  // ---- 360 px: B's app found again in a second panel; the grid, a sheet, a confirmation (its buttons stacked if they
  // don't hold on a row)
  const small = await B.open({ w: 360, h: 620 }),
    s = small.frame,
    lib = pane(s);
  await until(
    async () => (await rail(s).getByRole('button', { name: 'Stickers et emoji', exact: true }).count()) === 1,
    15000,
  );
  await rail(s).getByRole('button', { name: 'Stickers et emoji', exact: true }).click();
  await small.page.mouse.move(400, 500); // its bubble's tooltip gone from the shots
  check(
    (await until(async () => (await lib.locator('.lib-grid .image-grid-item').count()) >= 1, 8000)) &&
      (await lib.evaluate(e => e.scrollWidth <= e.clientWidth)),
    'stickers app, 360 px: the grid, nothing wider than the pane',
  );
  await both(small, '46i-stickers-360');
  await lib.getByRole('tab', { name: /^Emoji/ }).click();
  await both(small, '46j-emoji-360');
  await lib.locator('.lib-grid .image-grid-item').first().click();
  await lib.locator('[data-sheet="emoji"]').waitFor();
  await both(small, '46k-emoji-sheet-360');
  await lib.locator('[data-sheet="emoji"]').getByRole('button', { name: 'Supprimer' }).click();
  await s.getByRole('alertdialog').waitFor();
  await both(small, '46l-confirm-360');
  await s.getByRole('alertdialog').getByRole('button', { name: 'Annuler' }).click();
  await lib.getByRole('button', { name: 'Tous les emoji' }).click();
  await small.page.close();
  await b.page.bringToFront();

  // left as found: no app open
  await closeApp(g);
  await closeApp(f);
}
