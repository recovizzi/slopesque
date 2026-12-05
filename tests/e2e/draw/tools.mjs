// The drawing tools (openspec add-draw-app, tasks 2.23): the brush's strokes go into « Encre 1 », Maj makes « Encre 2 »;
// Points: a node dragged then Ctrl+Z puts it back; a text written in a font. The eraser and « Restaurer » are in
// eraser.mjs, mixing in mix.mjs.
import { check, shot, until } from '../lib.mjs';
import {
  aroundCentre,
  blank,
  boardArea,
  centre,
  differ,
  drag,
  grab,
  layerDetails,
  layerNames,
  tool,
  toHome,
} from './setup.mjs';

export async function ink(p) {
  const app = await blank(p);
  const c = await centre(boardArea(app));
  await tool(app, 'Pinceau').click();
  await drag(p, [
    { x: c.x - 120, y: c.y - 80 },
    { x: c.x - 20, y: c.y - 20 },
    { x: c.x + 100, y: c.y - 60 },
  ]);
  await until(async () => (await layerNames(app)).length === 1);
  await drag(p, [
    { x: c.x - 120, y: c.y + 20 },
    { x: c.x, y: c.y + 80 },
    { x: c.x + 100, y: c.y + 40 },
  ]);
  await until(async () => (await layerDetails(app))[0] === '2 traits');
  check(
    (await layerNames(app)).join() === 'Encre 1' && (await layerDetails(app))[0] === '2 traits',
    'draw: two brush strokes go into one layer « Encre 1 » (2 traits)',
  );
  await drag(
    p,
    [
      { x: c.x - 100, y: c.y + 110 },
      { x: c.x + 60, y: c.y + 120 },
    ],
    { keys: ['Shift'] },
  );
  check(
    await until(async () => (await layerNames(app)).join() === 'Encre 2,Encre 1'),
    'draw: a stroke with Maj makes a new layer « Encre 2 » above',
  );
  await shot(p.page, '73a-draw-ink');
  await toHome(p);
}

export async function points(p) {
  const app = await blank(p);
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await drag(p, [
    { x: c.x - 80, y: c.y - 60 },
    { x: c.x + 80, y: c.y + 60 },
  ]);
  await until(async () => (await layerNames(app)).length === 1);
  await tool(app, 'Sélection').click();
  const clip = await aroundCentre(app);
  const before = await grab(p, clip);
  await tool(app, 'Points').click();
  await p.page.mouse.click(c.x, c.y); // the vector's points show
  await p.page.waitForTimeout(200);
  await drag(p, [
    { x: c.x + 80, y: c.y + 60 },
    { x: c.x + 100, y: c.y + 110 },
  ]); // its bottom-right node
  await tool(app, 'Sélection').click();
  await p.page.waitForTimeout(200);
  const moved = await grab(p, clip);
  check(differ(before, moved) > 200, `draw: Points — a node dragged changes the shape (${differ(before, moved)} px)`);
  await p.page.keyboard.press('Control+z');
  await p.page.waitForTimeout(300);
  const back = await grab(p, clip);
  check(differ(before, back) < 30, `draw: Ctrl+Z puts the node back (${differ(before, back)} px left)`);
  await shot(p.page, '73b-draw-points');
  await toHome(p);
}

export async function text(p) {
  const app = await blank(p);
  const c = await centre(boardArea(app));
  const clip = await aroundCentre(app);
  const empty = await grab(p, clip);
  await tool(app, 'Texte').click();
  // the options bar loads the ten fonts: the list is opened once they are there (a list open while they load closes)
  await until(
    () => p.frame.evaluate(() => document.fonts.check('16px Pacifico') && document.fonts.check('16px Caveat')),
    15000,
  );
  const police = app.getByRole('button', { name: /^Police : / });
  const option = p.frame.locator('[role="option"][aria-label="Pacifico"]');
  await police.click();
  await option.waitFor({ timeout: 5000 });
  await option.click();
  check(
    (await app.getByRole('button', { name: /^Police : / }).getAttribute('aria-label')).includes('Pacifico'),
    'draw: Texte — the font list shows Pacifico chosen',
  );
  await p.page.mouse.click(c.x - 100, c.y - 40);
  // Fabric writes in its hidden textarea
  await until(() => p.frame.evaluate(() => document.activeElement?.tagName === 'TEXTAREA'), 5000);
  await p.page.keyboard.type('Salut Hugo');
  await p.page.keyboard.press('Escape');
  await p.page.mouse.click(c.x + 200, c.y + 200);
  await p.page.waitForTimeout(400);
  check(
    (await until(async () => (await layerNames(app))[0] === 'Texte 1')) && differ(empty, await grab(p, clip)) > 300,
    `draw: the text written is a layer « Texte 1 » and shows on the board (${differ(empty, await grab(p, clip))} px)`,
  );
  check(
    (await app.getByRole('button', { name: /^Police : / }).getAttribute('aria-label')).includes('Pacifico') &&
      (await layerDetails(app))[0] === 'Texte',
    'draw: the text layer is written in Pacifico (the options show it for the chosen layer)',
  );
  await shot(p.page, '73c-draw-text');
  await toHome(p);
}
