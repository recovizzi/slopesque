// Round 2 of Dessin (openspec add-draw-app, « 6. M6 »): the saving state under the name (« Enregistrement… » then
// « Enregistré », Ctrl+S right after a stroke, no « Enregistrer »), « Aucune » (its swatch left of the eyedropper, an
// ellipse without fill, the SVG's fill="none"), the new shapes, Maj + click on the layer rows, and the last 10 undo
// steps kept with the project through a fresh page load.
import fs from 'node:fs';
import { check, until } from '../lib.mjs';
import { exportWindow, openExport } from './outputs.mjs';
import { blank, boardArea, centre, drag, emptyHome, grab, layerNames, openApp, pane, tool, toHome } from './setup.mjs';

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

/** The export window's SVG download of the open project. */
async function svgDownload(p) {
  await openExport(p);
  const win = exportWindow(p.frame);
  const out = win.getByRole('region', { name: 'Télécharger' });
  await out.getByRole('group', { name: 'Format' }).getByRole('button', { name: 'SVG', exact: true }).click();
  const button = out.getByRole('button', { name: 'Télécharger', exact: true });
  await until(() => button.isEnabled(), 15000);
  const done = p.page.waitForEvent('download', { timeout: 15000 });
  await button.click();
  const file = fs.readFileSync(await (await done).path(), 'utf8');
  await win.getByRole('button', { name: 'Fermer', exact: true }).click();
  await win.waitFor({ state: 'detached' });
  return file;
}

const isRed = ([r, g, b]) => r > 190 && g < 120 && b < 120;

/** « Aucune » as the primary colour with a red secondary: an ellipse with no fill and a red outline. */
export async function none(p) {
  const app = await blank(p);
  const f = p.frame;
  const c = await centre(boardArea(app));
  await app.getByRole('button', { name: 'Couleur principale' }).click();
  const swatches = f.getByRole('dialog', { name: /principale/i });
  const aucune = swatches.getByRole('button', { name: 'Aucune (transparente)' });
  check(
    (await aucune.evaluate(e => e.nextElementSibling?.getAttribute('aria-label'))) === 'Pipette (I)',
    'draw: « Aucune » sits immediately left of the eyedropper in the swatches',
  );
  await aucune.click();
  check(
    (await aucune.getAttribute('aria-pressed')) === 'true' &&
      (await app.getByRole('button', { name: 'Couleur principale' }).getAttribute('class')).includes('is-none'),
    'draw: « Aucune » chosen — the bar’s primary chip shows the crossed checkerboard (is-none)',
  );
  await app.getByRole('button', { name: 'Couleur principale' }).click(); // closes the swatches
  await app.getByRole('button', { name: 'Couleur secondaire' }).click();
  await f
    .getByRole('dialog', { name: /secondaire/i })
    .getByRole('button', { name: '#e5484d', exact: true })
    .click();
  await app.getByRole('button', { name: 'Couleur secondaire' }).click();
  await tool(app, 'Formes').click();
  await app.getByRole('group', { name: 'Forme' }).getByRole('button', { name: 'Ellipse' }).click();
  await drag(p, [
    { x: c.x - 90, y: c.y - 50 },
    { x: c.x + 90, y: c.y + 50 },
  ]);
  await until(async () => (await layerNames(app)).length === 1);
  await tool(app, 'Sélection').click();
  await p.page.mouse.click(c.x + 300, c.y - 200); // nothing chosen: no handles over the outline
  await p.page.waitForTimeout(400);
  const row = await grab(p, { x: Math.round(c.x - 110), y: Math.round(c.y), width: 220, height: 1 });
  const px = x => [...row.data.subarray(4 * x, 4 * x + 3)];
  const middle = px(110);
  const red = [...Array(220).keys()].some(x => isRed(px(x)));
  const background = (await grab(p, { x: Math.round(c.x + 150), y: Math.round(c.y + 100), width: 1, height: 1 })).data;
  check(
    !isRed(middle) &&
      middle.every((v, i) => Math.abs(v - background[i]) < 6) &&
      red &&
      (await layerNames(app)).join() === 'Ellipse 1',
    `draw: the ellipse has no fill (its centre ${middle} is the board’s ${[...background.subarray(0, 3)]}) and a red outline`,
  );
  const svg = await svgDownload(p);
  check(
    /<ellipse|<path/.test(svg) && svg.includes('fill="none"'),
    'draw: the SVG of a project all vector has fill="none" for the ellipse',
  );
  // ---- the new shapes: one layer each, named after the shape
  const kinds = [
    ['Triangle', -140],
    ['Cœur', 0],
    ['Bulle', 140],
  ];
  for (const [kind, dx] of kinds) {
    await tool(app, 'Formes').click();
    await app.getByRole('group', { name: 'Forme' }).getByRole('button', { name: kind }).click();
    await drag(p, [
      { x: c.x + dx - 45, y: c.y + 70 },
      { x: c.x + dx + 45, y: c.y + 140 },
    ]);
  }
  check(
    await until(async () => (await layerNames(app)).join() === 'Bulle 1,Cœur 1,Triangle 1,Ellipse 1', 5000),
    `draw: the Triangle, Cœur and Bulle shapes draw layers « Triangle 1 », « Cœur 1 », « Bulle 1 » (${(await layerNames(app)).join()})`,
  );
  await shapeRows(p, app);
  await toHome(p);
}

/** Maj + click on a row adds the layer to the chosen ones (spec « Calques »: not a range); « Mixer » is then there. */
async function shapeRows(p, app) {
  const rows = app.locator('.draw-layer');
  const on = i => rows.nth(i).getAttribute('class');
  await rows.nth(0).locator('.draw-layer-pick').click();
  await rows
    .nth(2)
    .locator('.draw-layer-pick')
    .click({ modifiers: ['Shift'] });
  const state = await Promise.all([0, 1, 2, 3].map(async i => (await on(i)).includes('is-on')));
  check(
    state.join() === 'true,false,true,false',
    `draw: a click chooses a layer, Maj + click adds one — rows chosen ${state.map(s => (s ? '●' : '○')).join('')}`,
  );
  const more = rows.nth(2).getByRole('button', { name: 'Actions du calque' });
  await more.click();
  const mixer = p.frame.getByRole('menuitem', { name: /^Mixer/ }).first();
  check(
    (await mixer.getAttribute('aria-disabled')) !== 'true',
    'draw: with two layers chosen, « Mixer » is available in the « ⋯ » menu',
  );
  await more.click(); // closes the menu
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
