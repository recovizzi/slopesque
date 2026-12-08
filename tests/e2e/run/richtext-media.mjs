// Media in the Texte riche app (openspec: add-richtext-app, « Médias dans le document », « Tableaux »). A (Léa) puts an
// image in the document (Insérer → Image, the file chooser), makes it « Petite », centred, with a caption; « Remplacer »
// opens its menu (Image, GIF, Sticker) and a new file takes its place, its size, alignment and caption kept. In a table,
// an image goes in an empty cell by Insérer → Image, another pasted, a third dropped: each uploaded (« Envoi… » gone),
// nothing left blocking the sending; « Remplacer » in a cell: a new image, then a sticker, in the same cell. Sent: B
// (Hugo) reads the image and the cells' pictures. Shots 51a–51c, light and dark. Run after richtextTables() (the app
// closed).
import { check, shown, until } from '../lib.mjs';
import { png } from '../page.mjs';
import { both, launch, pane, toast } from './richtext-app.mjs';

const cellAt = (table, r, c) => table.locator('tr').nth(r).locator('td, th').nth(c);
/** `m` (one media) uploaded: no « Envoi… », its picture the server's. */
const uploaded = m =>
  until(
    async () =>
      (await m.count()) === 1 &&
      (await m.locator('.rt-media-busy').count()) === 0 &&
      /^(?!blob:).+/.test((await m.locator('img').getAttribute('src')) ?? ''),
    15000,
  );
/** A PNG chosen in the file chooser `open()` brings up. */
async function choose(p, open, name, colour) {
  const [chooser] = await Promise.all([p.page.waitForEvent('filechooser'), open()]);
  await chooser.setFiles({ name, mimeType: 'image/png', buffer: await png(p.frame, 640, 400, colour) });
}
/** Insérer → Image, a file chosen. */
const insertImage = (a, app, name, colour) =>
  choose(
    a,
    async () => {
      await app.locator('.rt-tools').getByRole('button', { name: 'Insérer', exact: true }).click();
      await a.frame.getByRole('menu', { name: 'Insérer' }).locator('button', { hasText: 'Image' }).click();
    },
    name,
    colour,
  );
/** « Remplacer » on the media `m` (selected first): its menu. */
async function replaceMenu(a, m) {
  await m.locator('img').click();
  await m.locator('.rt-media-bar').getByRole('button', { name: 'Remplacer' }).click();
  const menu = a.frame.locator('.rt-replace-menu');
  await menu.waitFor();
  return menu;
}
/** An image file given to the editor as a paste or a drop (at the centre of `target`) carries it. */
const giveImage = (f, target, type, buffer) =>
  target.evaluate(
    (el, [type, bytes]) => {
      const data = new DataTransfer();
      data.items.add(new File([new Uint8Array(bytes)], 'photo.png', { type: 'image/png' }));
      const r = el.getBoundingClientRect();
      const at = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true };
      el.dispatchEvent(
        type === 'paste'
          ? new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
          : new DragEvent('drop', { ...at, dataTransfer: data }),
      );
    },
    [type, [...buffer]],
  );

export async function richtextMedia({ a, b }) {
  const f = a.frame,
    app = pane(f),
    ed = app.locator('.rt-editor');
  await launch(f);
  await app.getByPlaceholder('Titre (facultatif)').fill('Photos de la soirée');
  await ed.click();
  await ed.pressSequentially('Le salon :');
  await ed.press('Enter');
  await ed.pressSequentially('Les photos :');

  // ---- an image, then « Remplacer » by another: size, alignment and caption kept
  await ed.locator('p', { hasText: 'Le salon' }).click();
  await ed.press('End');
  await insertImage(a, app, 'salon.png', '#2a9d8f');
  const top = ed.locator('.rt-media[data-media="image"]').first();
  check(await uploaded(top), 'richtext media: Insérer → Image puts an image in the document, uploaded');
  await top.locator('img').click();
  const bar = top.locator('.rt-media-bar');
  await bar.getByRole('button', { name: 'Petite' }).click();
  await bar.getByRole('button', { name: 'Centrer' }).click();
  await bar.getByRole('button', { name: 'Légende' }).click();
  await top.getByRole('textbox', { name: 'Légende' }).fill('Le salon');
  const first = await top.locator('img').getAttribute('src');
  const menu = await replaceMenu(a, top);
  check(
    (await menu.locator('[role="menuitem"]').allTextContents()).join(',') === 'Image,GIF,Sticker',
    'richtext media: « Remplacer » opens its menu under it: Image, GIF, Sticker',
  );
  await both(a, '51a-richtext-replace-menu');
  await choose(a, () => menu.locator('[role="menuitem"]', { hasText: 'Image' }).click(), 'salon-2.png', '#e76f51');
  check(
    (await until(async () => (await top.locator('img').getAttribute('src')) !== first, 10000)) &&
      (await uploaded(top)) &&
      /size-s/.test(await top.getAttribute('class')) &&
      /align-center/.test(await top.getAttribute('class')) &&
      (await top.getByRole('textbox', { name: 'Légende' }).inputValue()) === 'Le salon' &&
      (await ed.locator('p', { hasText: 'Les photos' }).count()) === 1,
    'richtext media: « Remplacer » → Image: the new image in its place, small, centred, its caption kept',
  );

  // ---- a table: an image in an empty cell by Insérer, by a paste, by a drop
  await ed.locator('p', { hasText: 'Les photos' }).click();
  await ed.press('End');
  await ed.press('Enter');
  await app.locator('.rt-tools').getByRole('button', { name: 'Tableau', exact: true }).click();
  const pick = f.getByRole('dialog', { name: 'Nouveau tableau' });
  await pick.getByRole('button', { name: '2 × 4', exact: true }).hover();
  await pick.getByRole('button', { name: '2 × 4', exact: true }).click();
  const table = ed.locator('table.rt-table');
  await until(async () => (await table.locator('tr').count()) === 4);
  for (const [i, t] of ['Photo', 'Qui'].entries()) {
    if (i) await ed.press('Tab');
    await ed.pressSequentially(t);
  }
  for (const [r, t] of [
    [1, 'Léa'],
    [2, 'Hugo'],
    [3, 'Zoé'],
  ]) {
    await cellAt(table, r, 1).click();
    await ed.pressSequentially(t);
  }
  const inCell = r => cellAt(table, r, 0).locator('.rt-media');
  await cellAt(table, 1, 0).click();
  await insertImage(a, app, 'lea.png', '#264653');
  check(await uploaded(inCell(1)), 'richtext media: Insérer → Image in an empty cell: the image there, uploaded');
  await cellAt(table, 2, 0).click();
  await giveImage(f, ed, 'paste', await png(f, 640, 400, '#e9c46a'));
  check(await uploaded(inCell(2)), 'richtext media: an image pasted in an empty cell: there, uploaded');
  await giveImage(f, cellAt(table, 3, 0), 'drop', await png(f, 640, 400, '#f4a261'));
  check(await uploaded(inCell(3)), 'richtext media: an image dropped on an empty cell: there, uploaded');

  // ---- « Remplacer » in a cell: an image, then a sticker
  const before = await inCell(1).locator('img').getAttribute('src');
  await choose(
    a,
    async () => (await replaceMenu(a, inCell(1))).locator('[role="menuitem"]', { hasText: 'Image' }).click(),
    'lea-2.png',
    '#8ab17d',
  );
  check(
    (await until(async () => (await inCell(1).locator('img').getAttribute('src')) !== before, 10000)) &&
      (await uploaded(inCell(1))) &&
      (await table.locator('.rt-media').count()) === 3,
    'richtext media: « Remplacer » → Image in a cell: the new image in the same cell, uploaded',
  );
  await (await replaceMenu(a, inCell(2))).locator('[role="menuitem"]', { hasText: 'Sticker' }).click();
  await f.locator('.rt-stickers .image-grid-item').first().click();
  check(
    await until(async () => (await cellAt(table, 2, 0).locator('.rt-media[data-media="sticker"]').count()) === 1),
    'richtext media: « Remplacer » → Sticker in a cell: the sticker in the same cell',
  );
  await cellAt(table, 3, 1).click();
  const send = app.getByRole('button', { name: 'Envoyer dans le chat' });
  check(
    (await until(async () => (await ed.locator('.rt-media-busy').count()) === 0)) &&
      (await until(async () => (await send.getAttribute('aria-disabled')) === null)),
    'richtext media: nothing left uploading, « Envoyer » allowed',
  );
  await both(a, '51b-richtext-cell-media');

  // ---- sent, read by B
  await send.click();
  check(await toast(f, 'Document envoyé dans le chat'), 'richtext media: sent');
  const card = b.frame.locator('.msg.has-doc').last();
  await until(async () => (await card.locator('.rt-card-title').textContent()) === 'Photos de la soirée', 10000);
  await card.getByRole('button', { name: 'Lire en entier' }).click();
  const read = b.frame.locator('.rt-reader');
  await shown(b.frame, '.rt-reader');
  check(
    (await until(async () => (await read.locator('table.rt-table td .rt-media img').count()) === 3)) &&
      (await read.locator('table.rt-table td .rt-media.is-sticker').count()) === 1 &&
      (await read.locator('.rt-media.size-s.align-center .rt-caption', { hasText: 'Le salon' }).count()) === 1,
    'richtext media: B reads the image (small, centred, captioned) and the three cells’ pictures',
  );
  await read.locator('table.rt-table tr').last().scrollIntoViewIfNeeded();
  await both(b, '51c-richtext-cell-media-reader');
  await read.getByRole('button', { name: 'Fermer' }).click();
  await until(async () => (await read.count()) === 0);

  // left as found: the app closed, the Salon shown
  await f.locator('.app-rail').getByRole('button', { name: 'Fermer Texte riche' }).click();
  const confirm = f.locator('.modal.apps-confirm');
  if (await until(async () => (await confirm.count()) === 1, 3000))
    await confirm.getByRole('button', { name: 'Fermer', exact: true }).click();
  await until(async () => (await pane(f).count()) === 0);
}
