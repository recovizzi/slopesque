// More drawn frames than the editor keeps composed (fix of 2026-12-06: a picture let go by a cache was emptied while
// the canvas still drew it — the canvas broke, drawn again in steps without being cleared): 20 frames, each with its
// own brush stroke on the « Animation » layer (20 cells, more than the 16 kept), the strip's thumbnails made, back to
// the first frame and a stroke drawn: no error, and the board still shows the paper around the strokes.
import { check, shot, until } from '../lib.mjs';
import { boardArea, centre, drag, pane, tool, toHome } from './setup.mjs';

const strip = app => app.getByRole('region', { name: 'Frise des images' });
const total = async app => Number((await strip(app).locator('.draw-strip-count').innerText()).split('/')[1]);

export async function manyCells(p) {
  const errors = [];
  const onError = e => errors.push(e.message);
  p.page.on('pageerror', onError);
  const f = p.frame,
    app = pane(f);
  await app.getByRole('button', { name: /^Page vide/ }).click();
  await f.getByRole('dialog').getByRole('switch', { name: 'Animation' }).click();
  await f.getByRole('dialog').getByRole('button', { name: 'Créer', exact: true }).click();
  await strip(app).waitFor({ timeout: 15000 });
  await p.page.waitForTimeout(500);
  const c = await centre(boardArea(app));
  await tool(app, 'Pinceau').click();
  const stroke = i =>
    drag(p, [
      { x: c.x - 120 + (i % 10) * 24, y: c.y - 60 + Math.floor(i / 10) * 60 },
      { x: c.x - 100 + (i % 10) * 24, y: c.y - 20 + Math.floor(i / 10) * 60 },
    ]);
  await stroke(0);
  for (let i = 1; i < 20; i++) {
    await strip(app).getByRole('button', { name: 'Actions sur les images' }).click();
    await f.getByRole('menuitem', { name: /^Dupliquer/ }).click();
    await p.page.waitForTimeout(120);
    await stroke(i);
  }
  check(await until(async () => (await total(app)) === 20), `draw: 20 frames, a stroke each (${await total(app)})`);
  await p.page.waitForTimeout(1500); // the strip's thumbnails
  await strip(app).locator('.draw-frame[aria-label^="Image 1,"]').click();
  await p.page.waitForTimeout(300);
  await stroke(5);
  await p.page.waitForTimeout(800);
  await shot(p.page, '83a-draw-many-cells');
  p.page.off('pageerror', onError);
  check(
    errors.length === 0,
    `draw: more drawn frames than kept composed — the canvas draws on without error (${errors[0] ?? 'none'})`,
  );
  await tool(app, 'Sélection').click();
  const also = app.getByLabel('Aussi sur').getByRole('button', { name: 'Fermer' });
  if (await also.count()) await also.click(); // the strip's « Aussi sur » after « Dupliquer »
  await toHome(p);
}
