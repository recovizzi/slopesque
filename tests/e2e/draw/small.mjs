// The editor in a narrow panel (360 px) and a low one (420 px high): nothing wider than the panel, the controls whole
// inside it, the layers in their pill; a rectangle can still be drawn.
import { check, shot, until } from '../lib.mjs';
import { inside, overflows } from '../run/helpers.mjs';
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
  await shot(p.page, `74-draw-${name.split(' ')[0]}`);
  await toHome(p);
}

export async function small(P) {
  const narrow = await P.open({ w: 360, h: 620 });
  await editorFits(narrow, '360 px');
  await narrow.page.close();
  const low = await P.open({ w: 780, h: 420 });
  await editorFits(low, '420 px high');
  await low.page.close();
}
