// Dessin, saving: the state under the name (« Enregistrement… » then « Enregistré », Ctrl+S right after a stroke, no
// « Enregistrer » button), and the last 10 undo steps kept with the project through a fresh page load.
import { check, until } from '../lib.mjs';
import { blank, boardArea, centre, drag, emptyHome, openApp, pane, toHome, tool } from './setup.mjs';

/** Léa draws a rectangle: the state goes « Enregistrement… » → « Enregistré »; Ctrl+S gives the Toast. */
export async function saving(p) {
  const app = await blank(p);
  const f = p.frame;
  const c = await centre(boardArea(app));
  check((await app.getByRole('button', { name: /Enregistrer/ }).count()) === 0, 'draw: no « Enregistrer » button');
  // the state is watched from the page (a mutation observer): « Enregistrement… » may last only a moment
  await f.evaluate(() => {
    const el = document.querySelector('.dw-title-state');
    window.sawSaving = false;
    new MutationObserver(() => {
      if (el.textContent.includes('Enregistrement…')) window.sawSaving = true;
    }).observe(el, { subtree: true, childList: true, characterData: true });
  });
  await tool(app, 'Formes').click();
  await drag(p, [
    { x: c.x - 60, y: c.y - 40 },
    { x: c.x + 60, y: c.y + 40 },
  ]);
  await p.page.keyboard.press('Control+s');
  check(
    await until(() => f.evaluate(() => window.sawSaving), 8000),
    'draw: after a change, the state under the name reads « Enregistrement… »',
  );
  check(
    (await until(async () => (await app.locator('.dw-title-state').innerText()).includes('Enregistré'), 8000)) &&
      (await until(async () => (await f.locator('.toast-text', { hasText: 'Projet enregistré' }).count()) > 0, 8000)),
    'draw: then « Enregistré », and Ctrl+S right after the stroke gives the Toast « Projet enregistré »',
  );
  await toHome(p);
}

/** Twelve brush strokes, the panel page closed and loaded afresh: ten undo steps, the first two strokes stay. */
export async function keptUndo(L) {
  const p = await L.open();
  await openApp(p.frame);
  await emptyHome(p);
  const app = await blank(p);
  const c = await centre(boardArea(app));
  await tool(app, 'Pinceau').click();
  for (let i = 0; i < 12; i++)
    await drag(p, [
      { x: c.x - 120, y: c.y - 110 + i * 18 },
      { x: c.x + 100, y: c.y - 100 + i * 18 },
    ]);
  await until(async () => ((await app.locator('.draw-layer small').allTextContents())[0] ?? '') === '12 traits');
  await app.getByRole('button', { name: 'Fermer', exact: true }).click();
  // the home shows at once, the card refreshed once the last save is written: the page is closed after it
  await until(async () => (await app.locator('.dw-project').innerText()).includes('1 calque'), 8000);
  await p.page.close();
  const q = await L.open(); // a fresh page load: nothing of the editor stays in memory
  const qa = pane(q.frame);
  await openApp(q.frame);
  await qa.locator('.dw-project').getByRole('button').first().click();
  await qa.locator('.draw-layer').first().waitFor({ timeout: 15000 });
  const undo = qa.getByRole('button', { name: /^Annuler/ });
  const traits = async () => (await qa.locator('.draw-layer small').allTextContents())[0];
  check(
    (await until(async () => (await traits()) === '12 traits')) && (await undo.isEnabled()),
    'draw: the project reopened after a reload has its 12 strokes and « Annuler » enabled',
  );
  for (let i = 0; i < 10; i++) {
    await undo.click();
    await q.page.waitForTimeout(80);
  }
  await q.page.waitForTimeout(300);
  check(
    (await until(async () => (await traits()) === '2 traits')) && (await undo.isDisabled()),
    `draw: 10 undos — the last 10 strokes are undone, the first two remain (${await traits()}), the 11th undo is disabled`,
  );
  await undo.click({ force: true }).catch(() => {});
  check((await traits()) === '2 traits', 'draw: an 11th undo does nothing');
  await toHome(q);
  return q;
}
