// The editor in a narrow panel (360 px) and a low one (420 px high): nothing wider than the panel, the controls whole
// inside it, the layers in their pill; a rectangle can still be drawn.
import { check, shot, until } from '../lib.mjs';
import { inside, overflows } from '../run/helpers.mjs';
import { contrastOverWhite, optionBars, smoothing } from './options.mjs';
import { blank, boardArea, centre, drag, openApp, tool, toHome } from './setup.mjs';

async function editorFits(p, name) {
  const f = p.frame;
  await openApp(f);
  const app = await blank(p);
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await drag(p, [
    { x: c.x - 50, y: c.y - 30 },
    { x: c.x + 40, y: c.y + 30 },
  ]);
  const pill = app.getByRole('button', { name: /^Calques / });
  check(
    await until(async () => (await pill.innerText()).includes('1/')),
    `draw: ${name} — a rectangle can still be drawn (the pill says « ${(await pill.innerText()).replace(/\s+/g, ' ')} »)`,
  );
  const out = await overflows(f, '.app-pane[data-app="draw"]');
  check(
    out.length === 0,
    `draw: ${name} — nothing wider than the panel${out.length ? ` (${out.slice(0, 3).join('; ')})` : ''}`,
  );
  const controls = [
    app.getByRole('toolbar', { name: 'Outils' }),
    app.getByRole('toolbar', { name: 'Zoom' }),
    app.getByRole('group', { name: 'Couleurs' }),
    app.getByRole('button', { name: 'Fermer', exact: true }),
    app.getByRole('button', { name: 'Exporter' }),
  ];
  const whole = [];
  for (const el of controls) whole.push(await inside(el));
  check(whole.every(Boolean), `draw: ${name} — tools, zoom, colours, Fermer and Exporter whole inside the panel`);
  check(
    (await pill.count()) === 1 && (await app.getByRole('region', { name: 'Calques' }).count()) === 0,
    `draw: ${name} — the layers in their pill, the panel closed until it is opened`,
  );
  await optionBars(p, name);
  await smoothing(p, name);
  if (!name.startsWith('360')) await contrastOverWhite(p, name);
  await p.page.keyboard.press('u'); // back to the shapes, what the rest of the step draws with
  await shot(p.page, `74-draw-${name.split(' ')[0]}`);
  if (name.startsWith('360')) await saveFailure(p, app);
  await toHome(p);
}

/** A save that fails (IndexedDB refusing a write) in a narrow panel: the title is hidden, but the failure and its
 *  « Réessayer » are shown in a pill, the name left out; retried once the device works, the pill is gone. */
async function saveFailure(p, app) {
  const f = p.frame;
  const title = app.locator('.draw-title');
  check((await title.count()) === 1 && !(await title.isVisible()), 'draw: 360 px — saved, no title (hidden)');
  await f.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    window.restoreIdb = () => (IDBObjectStore.prototype.put = put);
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  const c = await centre(boardArea(app));
  await drag(p, [
    { x: c.x - 60, y: c.y + 60 },
    { x: c.x + 60, y: c.y + 100 },
  ]);
  const retry = app.getByRole('button', { name: 'Réessayer' });
  check(
    (await until(() => retry.isVisible(), 10000)) &&
      (await title.isVisible()) &&
      !(await app.locator('.dw-title-name').isVisible()),
    'draw: 360 px — a save failure shows a pill with « Réessayer », the name left out',
  );
  const out = await overflows(f, '.app-pane[data-app="draw"]');
  check(
    (await inside(title)) && out.length === 0,
    `draw: 360 px — the failure pill is whole inside the panel${out.length ? ` (${out.slice(0, 3).join('; ')})` : ''}`,
  );
  await shot(p.page, '74b-draw-360-failure');
  await f.evaluate(() => window.restoreIdb());
  await retry.click();
  check(
    await until(async () => !(await title.isVisible()), 10000),
    'draw: 360 px — « Réessayer » saves, the pill goes away',
  );
}

export async function small(P) {
  const narrow = await P.open({ w: 360, h: 620 });
  await editorFits(narrow, '360 px');
  await narrow.page.close();
  const low = await P.open({ w: 780, h: 420 });
  await editorFits(low, '420 px high');
  await low.page.close();
}
