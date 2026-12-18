// Léa's first project: the home with its two starts, « Page vide » and the creation window (Carré, « Animation »,
// the backgrounds), a rectangle dragged with Formes (a layer row), undone and redone, saved by itself (no
// « Enregistrer »), Ctrl+S → « Enregistré » and the Toast « Projet enregistré », closed (the project card, 1/10).
import { check, shot, until } from '../lib.mjs';
import { blank, centre, drag, openApp, pane, tool } from './setup.mjs';

export async function firstProject({ l }) {
  const f = l.frame,
    app = pane(f);
  await openApp(f);
  check(
    (await until(async () => (await app.getByText('0/10').count()) === 1)) &&
      (await app.getByRole('button', { name: /^Page vide/ }).count()) === 1 &&
      (await app.getByRole('button', { name: /^Partir d’une image/ }).count()) === 1 &&
      (await app.getByText('Aucun projet').count()) === 1,
    'draw: the home — « Page vide » and « Partir d’une image », « Mes projets » 0/10, no project',
  );
  await shot(l.page, '70a-draw-home');

  // ---- the creation window
  await app.getByRole('button', { name: /^Page vide/ }).click();
  const dialog = f.getByRole('dialog');
  await dialog.waitFor();
  check(
    (await dialog.getByRole('heading', { name: 'Page vide' }).count()) === 1 &&
      (await dialog.getByRole('group', { name: 'Format' }).count()) === 1 &&
      (await dialog.getByRole('group', { name: 'Fond' }).count()) === 1 &&
      (await dialog.getByRole('switch', { name: 'Animation' }).count()) === 1,
    'draw: « Page vide » opens the creation window — Format, the « Animation » switch, Fond',
  );
  const square = dialog.getByRole('group', { name: 'Format' }).getByRole('button', { name: /^Carré/ });
  await square.click();
  check(
    (await until(async () => (await dialog.locator('.dw-new-now').innerText()).includes('1024 × 1024'))) &&
      (await dialog.getByRole('button', { name: 'Blanc' }).getAttribute('aria-pressed')) === 'true',
    'draw: Carré chosen — 1024 × 1024, the Blanc background pressed',
  );
  await shot(l.page, '70b-draw-new');
  await dialog.getByRole('button', { name: 'Créer', exact: true }).click();

  // ---- the editor
  const stage = app.locator('.draw-stage canvas').first();
  check(
    (await until(async () => (await stage.count()) >= 1, 15000)) &&
      (await app.getByRole('region', { name: 'Calques' }).count()) === 1 &&
      (await app.locator('.draw-layer').count()) === 0,
    'draw: « Créer » opens the editor — the canvas, the layers panel, no layer yet',
  );
  check(
    (await until(async () => (await app.locator('.dw-title').innerText()).includes('Enregistré'))) &&
      (await app.getByRole('button', { name: 'Enregistrer' }).count()) === 0,
    'draw: the title says « Enregistré », no « Enregistrer » (the saving is automatic)',
  );

  // ---- a rectangle (Formes: U), dragged
  await app.getByRole('button', { name: /\(U\)$/ }).click();
  const c = await centre(app.locator('.draw-stage'));
  await l.page.mouse.move(c.x - 100, c.y - 60);
  await l.page.mouse.down();
  await l.page.mouse.move(c.x + 20, c.y + 30, { steps: 8 });
  await l.page.mouse.move(c.x + 100, c.y + 60, { steps: 8 });
  await l.page.mouse.up();
  const rows = app.locator('.draw-layer');
  check(
    (await until(async () => (await rows.count()) === 1)) &&
      (await rows.first().innerText()).includes('Rectangle') &&
      (await app.locator('.draw-count').innerText()).startsWith('1/'),
    'draw: a rectangle dragged — a layer row « Rectangle », « 1/… » in the panel',
  );
  await shot(l.page, '70c-draw-rect');

  // ---- undo, redo
  const undo = app.getByRole('button', { name: /^Annuler/ }),
    redo = app.getByRole('button', { name: /^Rétablir/ });
  await undo.click();
  check(
    (await until(async () => (await rows.count()) === 0)) && (await redo.isEnabled()) && (await undo.isDisabled()),
    'draw: « Annuler » removes the layer — « Rétablir » ready',
  );
  await redo.click();
  check(
    (await until(async () => (await rows.count()) === 1)) && (await redo.isDisabled()),
    'draw: « Rétablir » brings it back',
  );

  // ---- Ctrl+S: saved at once, said by a Toast. « Rétablir » disabled itself and dropped the focus: the editor takes
  // it back a frame later, so the key waits for it (a slow machine presses before that frame)
  await until(() => f.evaluate(() => document.activeElement?.closest('.draw-editor') != null));
  await l.page.keyboard.press('Control+s');
  check(
    (await until(async () => (await f.locator('.toast-text', { hasText: 'Projet enregistré' }).count()) > 0, 8000)) &&
      (await app.locator('.dw-title').innerText()).includes('Enregistré'),
    'draw: Ctrl+S → « Enregistré » and the Toast « Projet enregistré »',
  );

  // ---- close: the home shows the card
  await app.getByRole('button', { name: 'Fermer', exact: true }).click();
  const card = app.locator('.dw-project');
  check(
    (await until(async () => (await card.count()) === 1)) &&
      (await app.getByText('1/10').count()) === 1 &&
      (await card.innerText()).includes('Sans titre') &&
      (await card.innerText()).includes('1 calque'),
    'draw: closed — the home shows the project card (« Sans titre », 1 calque), 1/10',
  );
  await shot(l.page, '70d-draw-home-1');
}

/** The project `firstProject` leaves in `l` (a rectangle, saved, closed: its card on the home), made alone: the seed
 *  of a step run without it. */
export async function aProject(l) {
  await openApp(l.frame);
  const app = await blank(l);
  const c = await centre(app.locator('.draw-stage'));
  await tool(app, 'Formes').click();
  await drag(l, [
    { x: c.x - 100, y: c.y - 60 },
    { x: c.x + 100, y: c.y + 60 },
  ]);
  await until(async () => (await app.locator('.draw-layer').count()) === 1);
  await until(async () => (await app.locator('.dw-title').innerText()).includes('Enregistré'));
  await app.getByRole('button', { name: 'Fermer', exact: true }).click();
  await until(async () => (await app.locator('.dw-project').innerText()).includes('1 calque'), 8000);
}
