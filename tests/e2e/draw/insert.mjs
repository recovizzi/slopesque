// « Insérer » in the Dessin (openspec add-book-app, « Insérer »: the same tool as a book's page, by the editor's
// profile, its pickers given by the app): in the column, its options Image, Sticker and Emoji; an image covering the
// board, a sticker of the room and an emoji at its centre, each a new layer; one Annuler takes the last back. In a
// wide panel and a 360 px one, the interface frosted (light) and dark. The shots `R2B-06-draw-insert-*`.
import { check, shot, until } from '../lib.mjs';
import { chooseFile, png } from '../page.mjs';
import { blank, openApp, toHome } from './setup.mjs';

const toneOf = app => app.locator('.draw-editor').getAttribute('data-glass');
const themeButton = app => app.getByRole('button', { name: /^Interface (sombre|givrée) — passer/ });
/** The layers' count (« 2/10 »: in their panel, its folded title or its pill). */
const layerCount = async app => Number((await app.locator('.draw-count').first().innerText()).split('/')[0]);
const LIGHT = { frost: 'light', dark: 'dark' };

async function setTone(app, tone) {
  if ((await toneOf(app)) !== tone) await themeButton(app).click();
  return until(async () => (await toneOf(app)) === tone);
}

/** A sticker added to the room's library by the chat's field (it waits above the field: sent). */
export async function roomSticker(p) {
  const f = p.frame;
  await chooseFile(f, 'Pastille.png', await png(f, 300, 300, '#e76f51'));
  await f.getByRole('button', { name: /^Sticker/ }).click();
  await until(async () => (await f.locator('.attach-bar img').count()) === 1, 8000);
  await f.locator('[data-name="text"]').press('Enter');
  await until(async () => (await f.locator('.attach-bar').count()) === 0, 8000);
}

/** « Insérer » chosen: in the column, else behind « Plus d'outils », else by its key. */
async function chooseInsert(p, app) {
  const button = app.getByRole('button', { name: /^Insérer \(M\)$/ });
  if (await button.isVisible().catch(() => false)) return button.click();
  const more = app.getByRole('button', { name: 'Plus d’outils' });
  if (await more.isVisible().catch(() => false)) {
    await more.click();
    return p.frame.getByRole('menuitem', { name: /^Insérer/ }).click();
  }
  return p.page.keyboard.press('m');
}

/** The tool in a `w` px panel, in `tone`: its options, an image, a sticker, an emoji, one step back. */
async function insertAt(p, w, tone) {
  const f = p.frame;
  const app = await blank(p);
  await setTone(app, tone);
  const at = `${LIGHT[tone]}-${w}`;
  const where = `draw: « Insérer » (${w} px, ${LIGHT[tone]})`;
  if (w >= 1000)
    check(
      await app.getByRole('button', { name: /^Insérer \(M\)$/ }).isVisible(),
      `${where} — in the tool column, as on a book's page`,
    );
  await chooseInsert(p, app);
  const options = app.getByRole('group', { name: 'Réglages : Insérer' });
  await options.waitFor({ timeout: 5000 });
  const names = await options
    .getByRole('button')
    .evaluateAll(bs => bs.map(b => b.getAttribute('aria-label') ?? b.innerText.trim()));
  check(
    JSON.stringify(names) === '["Image","Sticker","Emoji"]',
    `${where} — offers an image, a sticker, an emoji (${names.join(', ')})`,
  );
  await p.page.mouse.move(0, 0); // the tool's tip gone, its bar faded in
  await p.page.waitForTimeout(600);
  await shot(p.page, `R2B-06-draw-insert-tool-${at}`);

  await app.getByLabel('Image à insérer').setInputFiles({
    name: 'paysage.png',
    mimeType: 'image/png',
    buffer: await png(f, 900, 400, '#2a9d8f'),
  });
  check(await until(async () => (await layerCount(app)) === 1, 10000), `${where} — « Image »: a new layer`);
  await shot(p.page, `R2B-06-draw-insert-image-${at}`);

  await options.getByRole('button', { name: 'Sticker' }).click();
  const grid = f.locator('.picture-stickers .image-grid-item');
  check(
    await until(async () => (await grid.count()) >= 1, 8000),
    `${where} — « Sticker »: the room's stickers, as on a book's page`,
  );
  await shot(p.page, `R2B-06-draw-insert-stickers-${at}`);
  await grid.first().click();
  check(await until(async () => (await layerCount(app)) === 2, 10000), `${where} — a sticker: a new layer`);
  await shot(p.page, `R2B-06-draw-insert-sticker-${at}`);

  await options.getByRole('button', { name: 'Emoji' }).click();
  const pop = f.locator('.emoji-pop:not([hidden])');
  const emoji = pop.locator('button.emoji[aria-label^="🦊,"]').first();
  await pop.locator('input[type="search"]').fill('renard');
  await emoji.waitFor({ timeout: 10000 });
  await shot(p.page, `R2B-06-draw-insert-emoji-picker-${at}`);
  await emoji.click();
  check(await until(async () => (await layerCount(app)) === 3, 10000), `${where} — an emoji: a new layer`);
  await shot(p.page, `R2B-06-draw-insert-emoji-${at}`);

  const undo = app.getByRole('button', { name: /^Annuler/ });
  if (await undo.isVisible().catch(() => false)) await undo.click();
  else await p.page.keyboard.press('Control+z');
  check(await until(async () => (await layerCount(app)) === 2, 5000), `${where} — one Annuler takes the emoji back`);
  await toHome(p);
}

/** In the wide panel `m` (its chat in reach: the room's sticker added there) and a 360 px panel of `P`. */
export async function insert(m, P) {
  await roomSticker(m);
  for (const tone of ['frost', 'dark']) await insertAt(m, 1000, tone);
  const narrow = await P.open({ w: 360, h: 620 });
  await openApp(narrow.frame);
  for (const tone of ['frost', 'dark']) await insertAt(narrow, 360, tone);
  await narrow.page.close();
}
