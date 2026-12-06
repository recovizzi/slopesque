// The composition in the editor (add-draw-motion, spec « Composition : créer », « entrer et appliquer », « mixer et
// figer »): a rectangle drawn on a square of 1024 px, « Animer ce calque » (« Réduire à 800 px » first) — the editor
// in it, its breadcrumb and « ✓ Appliquer » —, Échap back to the project (its row: the composition's badge ↻), a
// double click on the row back in, « Appliquer » out, then « Figer en images » confirmed: the composition becomes a
// picture (a still project), no longer reopened.
import { check, shot, until } from '../lib.mjs';
import { blank, boardArea, centre, drag, layerDetails, tool, toHome } from './setup.mjs';

const trail = app => app.getByRole('navigation', { name: 'Niveaux' });

export async function compose(p) {
  const app = await blank(p);
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await drag(p, [
    { x: c.x - 80, y: c.y - 50 },
    { x: c.x + 60, y: c.y + 40 },
  ]);
  await until(async () => (await app.locator('.draw-layer').count()) === 1);
  await tool(app, 'Sélection').click();
  await app.locator('.draw-layer').first().getByRole('button', { name: 'Actions du calque' }).click();
  await p.frame.getByRole('menuitem', { name: 'Animer ce calque' }).click();
  // a square of 1024 px: larger than an animation's side, « Réduire à 800 px » proposed first
  const reduce = app.getByRole('button', { name: 'Réduire à 800 px' });
  check(
    await until(async () => (await reduce.count()) === 1),
    'draw: on a 1024 px canvas, « Animer ce calque » proposes « Réduire à 800 px » first',
  );
  await reduce.click();
  check(
    await until(async () => (await trail(app).count()) === 1),
    'draw: « Animer ce calque » opens the composition, its breadcrumb at the top',
  );
  check(
    (await trail(app).innerText()).includes('Projet') &&
      (await trail(app).getByRole('button', { name: 'Appliquer' }).count()) === 1,
    `draw: the breadcrumb says « Projet › … » with « ✓ Appliquer » (${(await trail(app).innerText()).replace(/\s+/g, ' ')})`,
  );
  await shot(p.page, '79a-draw-comp-open');

  await p.page.mouse.click(c.x + 150, c.y + 150); // nothing chosen
  await p.page.keyboard.press('Escape');
  check(
    await until(async () => (await trail(app).count()) === 0),
    'draw: Échap, nothing chosen, goes back to the project',
  );
  check(
    (await app.locator('.draw-layer').first().locator('.draw-comp-badge').count()) === 0,
    'draw: the composition’s row has no loop badge any more',
  );
  await app.locator('.draw-layer').first().getByRole('button', { name: 'Actions du calque' }).click();
  check(
    (await p.frame.getByRole('menuitemradio', { name: 'En boucle' }).getAttribute('aria-checked')) === 'true',
    'draw: « En boucle » is set in the composition’s « ⋯ » (its only place)',
  );
  await app.locator('.draw-layer').first().getByRole('button', { name: 'Actions du calque' }).click(); // closes it

  await app.locator('.draw-layer .draw-layer-pick').first().dblclick();
  check(await until(async () => (await trail(app).count()) === 1), 'draw: a double click on its row opens it again');
  await trail(app).getByRole('button', { name: 'Appliquer' }).click();
  check(await until(async () => (await trail(app).count()) === 0), 'draw: « ✓ Appliquer » goes back to the project');

  await app.locator('.draw-layer').first().getByRole('button', { name: 'Actions du calque' }).click();
  await p.frame.getByRole('menuitem', { name: 'Figer en images' }).click();
  const ask = p.frame.getByRole('alertdialog');
  await ask.waitFor({ timeout: 10000 });
  check(
    (await ask.innerText()).includes('Figer en images ?'),
    'draw: « Figer en images » asks first, its pictures and weight said',
  );
  await ask.getByRole('button', { name: 'Figer' }).click();
  check(
    await until(async () => (await layerDetails(app))[0]?.startsWith('Image'), 10000),
    `draw: frozen, the composition is a picture (${(await layerDetails(app)).join()})`,
  );
  await toHome(p);
}
