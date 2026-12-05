// « Mixer en une image » and « Pixelliser » (spec « Mixer, combiner, pixelliser »): the result is placed on the very box
// of what it replaces, no jump — the board's pixels read before and after stay within a small tolerance.
import { check, shot, until } from '../lib.mjs';
import { fromPicture } from './erase.mjs';
import { aroundCentre, boardArea, centre, differ, drag, grab, layerNames, tool, toHome } from './setup.mjs';

/** The « ⋯ » menu of the row `row` (the top one is 0), its entry `item` taken. */
async function menu(p, app, row, item) {
  await app.locator('.draw-layer').nth(row).getByRole('button', { name: 'Actions du calque' }).click();
  await p.frame.getByRole('menuitem', { name: item }).click();
}

export async function mix(p) {
  const app = await fromPicture(p, 'fond.png', '#2a9d8f');
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await drag(p, [
    { x: c.x - 90, y: c.y - 70 },
    { x: c.x + 50, y: c.y + 30 },
  ]);
  await until(async () => (await layerNames(app)).length === 2);
  await tool(app, 'Sélection').click();
  await p.page.mouse.click(c.x - 190, c.y - 190); // nothing chosen: the board alone
  const clip = await aroundCentre(app);
  const before = await grab(p, clip);
  const rows = app.locator('.draw-layer .draw-layer-pick');
  await rows.nth(0).click();
  await rows.nth(1).click({ modifiers: ['Control'] });
  await until(async () => (await app.locator('.draw-layer.is-on').count()) === 2);
  await menu(p, app, 0, 'Mixer en une image');
  check(
    await until(async () => (await layerNames(app)).length === 1),
    `draw: « Mixer en une image » — the picture and the shape become one layer (${(await layerNames(app)).join()})`,
  );
  await p.page.mouse.click(c.x - 190, c.y - 190);
  await p.page.waitForTimeout(500);
  const mixed = await grab(p, clip);
  check(
    differ(before, mixed) < 400,
    `draw: the mixed picture is on the same box, no jump (${differ(before, mixed)} px differ)`,
  );
  await shot(p.page, '73e-draw-mixed');

  // Pixelliser: a shape made a picture, its box kept
  await tool(app, 'Formes').click();
  await drag(p, [
    { x: c.x - 120, y: c.y - 110 },
    { x: c.x - 30, y: c.y - 40 },
  ]);
  await until(async () => (await layerNames(app)).length === 2);
  await tool(app, 'Sélection').click();
  await p.page.mouse.click(c.x + 190, c.y - 190);
  const shapes = await grab(p, clip);
  await menu(p, app, 0, 'Pixelliser');
  await until(
    async () => (await app.locator('.draw-layer .draw-layer-name small').first().innerText()).startsWith('Image'),
    10000,
  );
  await p.page.waitForTimeout(700);
  await p.page.mouse.click(c.x + 190, c.y - 190);
  await p.page.waitForTimeout(300);
  const pixelised = await grab(p, clip);
  check(
    (await app.locator('.draw-layer').count()) === 2 &&
      (await app.locator('.draw-layer .draw-layer-name small').first().innerText()).startsWith('Image') &&
      differ(shapes, pixelised) < 400,
    `draw: « Pixelliser » makes the shape a picture and keeps its box (${differ(shapes, pixelised)} px differ)`,
  );
  await toHome(p);
}
