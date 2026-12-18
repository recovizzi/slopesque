// The books kept on the device: the panel closed and opened again (the same browser: OPFS), the book left open in the
// studio found again, then the home with its three books. Then the screens — the home, « Nouveau livre », the
// Paramètres, the book open — in light and dark, 360, 780 and 1280 px wide, and in a low panel (420 px): nothing
// wider than the panel.
import { check, shot, until } from '../lib.mjs';
import { overflows } from '../page.mjs';
import { BOOKS } from './home.mjs';
import { back, cards, eachScreen, EDITOR_LOAD, newBookWindow, openBook, pane, toHome } from './setup.mjs';

export async function kept(L, first) {
  const f = first.frame;
  await pane(f).locator('.mph-book-open', { hasText: BOOKS[1] }).click();
  await pane(f).locator('.mph-studio .mph-editor-pane').waitFor({ timeout: 15000 });
  await first.page.close();
  const p = await L.open();
  await p.frame.locator('.app-open .app-bubble[data-flip="book"]').waitFor({ timeout: 15000 });
  await openBook(p.frame);
  check(
    (await until(async () => (await pane(p.frame).locator('.mph-studio .mph-editor-pane').count()) === 1, 10000)) &&
      (await pane(p.frame).locator('.app-frame-name').innerText()).includes(BOOKS[1]),
    'book: the panel opened again — the book left open is open again (« Voyage en mer »)',
  );
  check(await back(p.frame, BOOKS[1]), 'book: « Retour » — the home');
  check((await cards(p.frame).count()) === 3, 'book: the three books are still there (kept on the device)');
  await p.page.close();
}

const SIZES = [
  { w: 360, h: 620 },
  { w: 780, h: 620 },
  { w: 1280, h: 620 },
  { w: 360, h: 420, low: true },
];

/** The width of the panel overflowed by nothing of the app's pane. */
async function fits(f, what) {
  const out = await overflows(f, '.app-pane[data-app="book"]');
  check(out.length === 0, `book: ${what} — nothing wider than the panel${out.length ? ` (${out.join(', ')})` : ''}`);
}

export async function sizes(L) {
  await eachScreen(
    L,
    SIZES,
    // the home, whatever book an earlier step left open
    async p => {
      await openBook(p.frame);
      await toHome(p.frame);
    },
    async (p, colors, { w, h, low }) => {
      const f = p.frame,
        app = pane(f),
        name = `${w}${low ? `x${h}` : ''}-${colors}`;
      await p.page.mouse.move(5, 5); // the rail's tooltip gone
      await until(async () => (await cards(f).count()) === 3, 10000);
      await fits(f, `the home, ${name}`);
      await shot(p.page, `92-book-home-${name}`);
      const dialog = await newBookWindow(f);
      await shot(p.page, `92-book-new-${name}`);
      await dialog.getByRole('button', { name: 'Annuler' }).click();
      await dialog.waitFor({ state: 'detached' });
      await app.getByRole('button', { name: 'Paramètres' }).click();
      const win = f.getByRole('dialog', { name: 'Paramètres' });
      await win.getByRole('tab', { name: 'Stockage' }).click();
      await shot(p.page, `92-book-settings-${name}`);
      await win.getByRole('button', { name: 'Fermer', exact: true }).click();
      await win.waitFor({ state: 'detached' });
      await app.locator('.mph-book-open', { hasText: BOOKS[2] }).click();
      // the drawing's editor read, not « Lecture de la page… »
      await app.locator('.mph-studio .draw-editor').waitFor({ timeout: EDITOR_LOAD });
      await fits(f, `the book open, ${name}`);
      await shot(p.page, `92-book-studio-${name}`);
      await back(f, BOOKS[2]);
    },
  );
}
