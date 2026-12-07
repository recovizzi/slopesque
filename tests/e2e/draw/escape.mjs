// Échap with a layer's « ⋯ » menu open (openspec fix-escape-layers): the menu closes and nothing else — the panel and
// the editor stay open, as does the editor's chosen layer.
import { check, holds, until } from '../lib.mjs';
import { blank, boardArea, centre, drag, layerNames, tool, toHome } from './setup.mjs';

export async function escapeMenu(m) {
  const app = await blank(m);
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await drag(m, [
    { x: c.x - 60, y: c.y - 30 },
    { x: c.x, y: c.y + 30 },
  ]);
  await until(async () => (await layerNames(app)).length === 1);
  await app.locator('.draw-layer').first().getByRole('button', { name: 'Actions du calque' }).click();
  const menu = m.frame.getByRole('menu');
  check(await until(async () => (await menu.count()) === 1), 'draw: the layer’s « ⋯ » menu opens');
  await m.page.keyboard.press('Escape');
  check(await until(async () => (await menu.count()) === 0), 'draw: Échap closes the layer’s « ⋯ » menu');
  // the panel closes through a message to the page: give it time to show
  check(
    await holds(
      async () =>
        !m.frame.isDetached() &&
        m.page.frames().some(f => f === m.frame) &&
        (await app.locator('.draw-editor').count()) === 1,
      1200,
    ),
    'draw: …and only it — the panel and the editor stay open',
  );
  await toHome(m);
}
