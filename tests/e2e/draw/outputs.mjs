// The export window's outputs: a drawing sent to the chat and read by Hugo, added to the room's stickers and
// to its emoji (the counts on the cards move, Hugo's lists get them). Léa draws; Hugo's panel shows the chat.
import { check, shot, until } from '../lib.mjs';
import { blank, boardArea, centre, drag, tool, toHome } from './setup.mjs';

export const exportWindow = frame => frame.getByRole('dialog', { name: 'Exporter et envoyer' });
export const card = (frame, name) => exportWindow(frame).getByRole('region', { name });
/** The window opened from the editor's round « Exporter », its previews rendered. */
export async function openExport(p) {
  await p.frame.getByRole('button', { name: 'Exporter' }).click();
  await exportWindow(p.frame).waitFor();
  await until(
    () =>
      exportWindow(p.frame)
        .locator('.dw-export-preview img')
        .count()
        .then(n => n === 1),
    15000,
  );
  await p.page.waitForTimeout(500);
}
/** A card's button once its render is done (a weight measured), then clicked. */
export async function press(p, name, label) {
  const button = card(p.frame, name).getByRole('button', { name: label, exact: true });
  await until(() => button.isEnabled(), 20000);
  await button.click();
}
const counted = async (p, name, re) =>
  Number(re.exec(await card(p.frame, name).locator('.dw-out-help').innerText())?.[1] ?? -1);
const pictures = h => h.frame.locator('.msg .msg-open > img').count();

/** A rectangle drawn, in a new project. */
export async function rectangle(p) {
  const app = await blank(p);
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await drag(p, [
    { x: c.x - 90, y: c.y - 60 },
    { x: c.x + 90, y: c.y + 60 },
  ]);
  await app.locator('.draw-layer').first().waitFor();
  return app;
}

/** The export window of a rectangle drawn in `m` (its panel in front), opened. */
async function exportRectangle(m) {
  await m.page.bringToFront();
  await rectangle(m);
  await openExport(m);
}

/** « Envoyer » on the chat's card; true once Hugo (`h`) reads the drawing as a picture. */
async function sendToChat(m, h) {
  const before = await pictures(h);
  await press(m, 'Envoyer dans le chat', 'Envoyer');
  return until(async () => (await pictures(h)) === before + 1, 15000);
}

/** The export window closed, back to Dessin's home. */
async function leaveExport(m) {
  await exportWindow(m.frame).getByRole('button', { name: 'Fermer', exact: true }).click();
  await exportWindow(m.frame).waitFor({ state: 'detached' });
  await toHome(m);
}

export async function outputs({ m, h }) {
  await exportRectangle(m);
  const f = m.frame;
  check(
    (await card(f, 'Envoyer dans le chat').count()) === 1 &&
      (await card(f, 'Ajouter aux stickers du salon').count()) === 1 &&
      (await card(f, 'Ajouter aux emoji du salon').count()) === 1 &&
      (await card(f, 'Télécharger').count()) === 1 &&
      (await card(f, 'Répondre à Hugo avec ce dessin').count()) === 0,
    'draw: the export window — the chat, the stickers, the emoji and the download cards, no return path for a blank project',
  );
  await shot(m.page, '75a-draw-export');

  // ---- sent to the chat, read by Hugo
  check(await sendToChat(m, h), 'draw: « Envoyer » — Hugo reads the drawing in the chat as a picture from Léa');
  await exportWindow(f).waitFor({ state: 'attached' });

  // ---- a sticker, an emoji: the counts move
  const stickers = await counted(m, 'Ajouter aux stickers du salon', /(\d+)\/60/);
  await press(m, 'Ajouter aux stickers du salon', 'Ajouter');
  check(
    await until(async () => (await counted(m, 'Ajouter aux stickers du salon', /(\d+)\/60/)) === stickers + 1, 15000),
    `draw: « Ajouter » to the stickers — the card's count goes from ${stickers} to ${stickers + 1}`,
  );
  const emoji = await counted(m, 'Ajouter aux emoji du salon', /(\d+)\/100/);
  await card(f, 'Ajouter aux emoji du salon').getByRole('textbox', { name: 'Nom' }).fill('dessin_e2e');
  await press(m, 'Ajouter aux emoji du salon', 'Ajouter');
  check(
    await until(async () => (await counted(m, 'Ajouter aux emoji du salon', /(\d+)\/100/)) === emoji + 1, 15000),
    `draw: « Ajouter » to the emoji — the card's count goes from ${emoji} to ${emoji + 1}`,
  );
  await shot(m.page, '75b-draw-export-added');
  await leaveExport(m);
}

/** A drawing of Léa's sent to the chat and read by Hugo (what `outputs` sends first), made alone: the seed of a step
 *  run without it. */
export async function sentDrawing(m, h) {
  await exportRectangle(m);
  await sendToChat(m, h);
  await leaveExport(m);
}
