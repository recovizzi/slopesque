// What the steps of the Ma Petite Histoire suite share: the app opened from the launcher (ready: its tile opens it
// without the development build's « Bientôt » switch, checked at the first opening, TS-APP-02), its pane, a book made
// from the home, a toast waited for, a panel of a size.
import { launch } from '../apps.mjs';
import { scheme } from '../page.mjs';
import { check, quiet, setViewport, until } from '../lib.mjs';

export const pane = frame => frame.locator('.app-pane[data-app="book"]');
export const cards = frame => pane(frame).locator('.mph-book');
export const titles = frame => pane(frame).locator('.mph-book-title').allInnerTexts();
export const toastSays = (frame, text) =>
  until(async () => (await frame.locator('.toast-text', { hasText: text }).count()) > 0, 8000);
/** The toast saying `text` closed (its ✕): the same sentence said again shows anew. */
export async function closeToast(frame, text) {
  const toast = frame.locator('.toast', { hasText: text });
  await toast.getByRole('button', { name: 'Fermer' }).click();
  return until(async () => (await toast.count()) === 0);
}

export const welcome = frame => pane(frame).locator('.mph-welcome');

/** Ma Petite Histoire opened (or brought back from the rail), its home or a book shown; its welcome animation, the
 *  first time in a panel, ended by a click (`welcome: 'keep'`: left playing). */
let readyChecked = false;

export async function openBook(frame, { welcome: keep = 'skip' } = {}) {
  await frame.evaluate(() => localStorage.removeItem('slp-apps-try-soon'));
  await launch(frame, 'Ma Petite Histoire');
  const shown = pane(frame).locator('.mph-home, .mph-studio').first();
  if (!readyChecked) {
    readyChecked = true;
    const opened = await shown.waitFor({ timeout: 15000 }).then(
      () => true,
      () => false,
    );
    check(opened, 'book: its tile opens Ma Petite Histoire, the « Bientôt » apps not asked for (TS-APP-02)');
  }
  await shown.waitFor({ timeout: 15000 });
  if (keep === 'keep' || !(await welcome(frame).count())) return;
  await welcome(frame)
    .click({ timeout: 1000 })
    .catch(() => {});
  await welcome(frame).waitFor({ state: 'detached', timeout: 5000 });
}

/** The « Nouveau livre » window, from the first book's button or « Nouveau livre ▾ › Nouveau livre… ». */
export async function newBookWindow(frame) {
  const app = pane(frame);
  const first = app.getByRole('button', { name: 'Créer mon premier livre' });
  if (await first.count()) await first.click();
  else {
    await app.getByRole('button', { name: /^Nouveau livre/ }).click();
    await frame.getByRole('menuitem', { name: 'Nouveau livre…' }).click();
  }
  const dialog = frame.getByRole('dialog', { name: 'Nouveau livre' });
  await dialog.waitFor();
  return dialog;
}

/** The title and the format filled in the window, « Créer »: the book opens. */
export async function create(frame, dialog, title, format = 'Carré') {
  await dialog.getByRole('textbox', { name: /^Titre/ }).fill(title);
  await dialog
    .getByRole('group', { name: 'Format' })
    .getByRole('button', { name: new RegExp(`^${format}`) })
    .click();
  await dialog.getByRole('button', { name: 'Créer', exact: true }).click();
  await pane(frame).locator('.mph-studio .mph-editor-pane').waitFor({ timeout: 15000 });
}

/** Back from the book (« Retour »): the home, the book's card on it. */
export async function back(frame, title) {
  await pane(frame).getByRole('button', { name: 'Retour' }).click();
  return until(async () => (await titles(frame)).includes(title), 10000);
}

/** A new book from the home, then back to the home. */
export async function makeBook(frame, title, format) {
  await create(frame, await newBookWindow(frame), title, format);
  return back(frame, title);
}

/** One of the card's actions (its « ⋯ » menu). */
export async function cardAction(frame, title, action) {
  await pane(frame)
    .getByRole('button', { name: `Actions : ${title}` })
    .first()
    .click();
  await frame.getByRole('menuitem', { name: action }).click();
}

/** Each panel enters the room: 20 joins a minute an account (LIMITS.joins), so past 16 in a minute, the next waits. */
const joins = [];
async function paced() {
  const since = () => Date.now() - 60_000;
  while (joins.length && joins[0] < since()) joins.shift();
  if (joins.length >= 16) await quiet(joins[0] - since() + 1000);
  joins.push(Date.now());
}

/** A panel of `P` in the room it was in, `w` × `h` in `colors`; the page around it larger. */
export async function panel(P, { w, h, colors = 'light' }) {
  await paced();
  const page = await P.ctx.newPage();
  await setViewport(page, { width: Math.max(1280, w + 80), height: Math.max(760, h + 80) });
  await page.goto('https://example.org/');
  const p = { page, frame: await P.clickIcon(page, { size: { w, h } }) };
  await scheme(p, colors);
  return p;
}
