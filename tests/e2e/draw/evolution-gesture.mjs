// The gesture on an evolving layer (openspec add-draw-motion decisions 30-32, spec « Évolution : modifier entre deux
// étapes », « le menu du calque »): moved on a frame between its Début and its Fin, a rectangle gets a step there (the
// banner « ◆ Début | 2 | Fin ◆ »), one Annuler takes it back; two rectangles evolving together, both chosen, dragged
// with the mouse between the steps: each gets its step there, their Débuts stay; « Déplacer toute l’évolution » from
// the « ⋯ »: the options bar says « Toute l’évolution », the next drag moves the whole evolutions (no step), then the
// mode is gone.
import { check, shot, until } from '../lib.mjs';
import { rectangle } from './layers-panel.mjs';
import { blank, boardArea, centre, counter, differ, drag, grab, rows, strip, toHome } from './setup.mjs';

/** The step marks of a row, « Début 1, 2 5, Fin 10 ». */
const marks = (app, row) =>
  rows(app)
    .nth(row)
    .getByRole('button', { name: /^Étape / })
    .evaluateAll(es => es.map(e => e.getAttribute('aria-label').replace(/^Étape (\S+) : image /, '$1 ')).join(', '));

const toFrame = (app, n) => strip(app).locator(`.draw-frame[aria-label^="Image ${n},"]`).click();

/** The chosen rows: the first alone, then each other one added (Ctrl + click). */
async function choose(app, ...indices) {
  await rows(app).nth(indices[0]).locator('.draw-layer-pick').click();
  for (const i of indices.slice(1))
    await rows(app)
      .nth(i)
      .locator('.draw-layer-pick')
      .click({ modifiers: ['Control'] });
}

/** « Faire évoluer » from the row's « ⋯ », 1 s as the window opens: the editor on the Fin, frame 10 of 10. */
async function evolveFrom(p, app, row, how) {
  await rows(app).nth(row).getByRole('button', { name: 'Actions du calque' }).click();
  await p.frame.getByRole('menuitem', { name: 'Faire évoluer' }).click();
  const w = p.frame.getByRole('dialog', { name: 'Ajouter des images' });
  await w.getByRole('button', { name: 'Ajouter', exact: true }).click();
  check(await until(async () => (await counter(app)) === '10 / 10'), `draw: ${how} — 1 s, the editor on the Fin`);
}

export async function evolutionGesture(p) {
  // one rectangle: moved on frame 5, between its Début and its Fin, it gets a step there
  let app = await blank(p, 'Sticker');
  await rectangle(p, app);
  await choose(app, 0);
  await evolveFrom(p, app, 0, 'a rectangle evolves');
  await app.locator('.draw-editor').focus();
  for (let i = 0; i < 5; i++) await p.page.keyboard.press('Shift+ArrowRight');
  await toFrame(app, 5);
  await choose(app, 0);
  await app.locator('.draw-editor').focus();
  await p.page.keyboard.press('Shift+ArrowDown');
  const banner = app.getByRole('toolbar', { name: /^Évolution de / });
  const steps = () =>
    banner
      .getByRole('group', { name: 'Étapes' })
      .getByRole('button')
      .evaluateAll(es => es.map(e => e.textContent).join(' | '));
  check(
    await until(
      async () => (await steps()) === '◆ Début | 2 | Fin ◆' && (await marks(app, 0)) === 'Début 1, 2 5, Fin 10',
    ),
    `draw: moved on frame 5 — a step there, the banner « ${await steps()} », the marks « ${await marks(app, 0)} »`,
  );
  await shot(p.page, '79d-draw-step-between');
  await app.getByRole('button', { name: /^Annuler/ }).click();
  check(
    await until(async () => (await marks(app, 0)) === 'Début 1, Fin 10'),
    `draw: one Annuler takes the step back (${await marks(app, 0)})`,
  );
  await toHome(p);

  // two rectangles evolving together (still: the Début and the Fin alike), both chosen, dragged on frame 5
  app = await blank(p, 'Sticker');
  for (const dx of [-150, 150]) await rectangle(p, app, dx);
  await choose(app, 0, 1);
  await evolveFrom(p, app, 1, 'two rectangles evolve together');
  const c = await centre(boardArea(app));
  const places = [-150, 150].map(dx => ({
    x: Math.round(c.x - 70 + dx),
    y: Math.round(c.y - 40),
    width: 80,
    height: 80,
  }));
  const look = () => Promise.all(places.map(r => grab(p, r)));
  await toFrame(app, 1);
  await p.page.waitForTimeout(600);
  const start = await look();
  await toFrame(app, 5);
  await choose(app, 0, 1);
  await p.page.waitForTimeout(600);
  const at = { x: Math.round(c.x - 180), y: Math.round(c.y) };
  await drag(p, [at, { x: at.x, y: at.y + 30 }, { x: at.x, y: at.y + 60 }]);
  const both = async want => (await marks(app, 0)) === want && (await marks(app, 1)) === want;
  check(
    await until(() => both('Début 1, 2 5, Fin 10')),
    `draw: the two chosen dragged on frame 5 — each a step there (${await marks(app, 0)} / ${await marks(app, 1)})`,
  );
  await toFrame(app, 1);
  await p.page.waitForTimeout(800);
  const after = await look();
  check(
    after.every((x, i) => differ(start[i], x) < 40),
    `draw: on the Début both are where they were (${after.map((x, i) => differ(start[i], x))})`,
  );
  await app.getByRole('button', { name: /^Annuler/ }).click();
  check(await until(() => both('Début 1, Fin 10')), 'draw: one Annuler takes both steps back');

  // « Déplacer toute l’évolution »: the next drag moves both whole evolutions, no step added; then the mode is gone
  await toFrame(app, 5);
  await choose(app, 0, 1);
  await rows(app).nth(0).getByRole('button', { name: 'Actions du calque' }).click();
  await p.frame.getByRole('menuitem', { name: 'Déplacer toute l’évolution' }).click();
  const chip = app.getByText('Toute l’évolution', { exact: true });
  check(
    await until(async () => (await chip.count()) === 1),
    'draw: « Déplacer toute l’évolution » — the options bar says « Toute l’évolution »',
  );
  await p.page.waitForTimeout(600);
  await drag(p, [at, { x: at.x, y: at.y + 30 }, { x: at.x, y: at.y + 60 }]);
  check(
    await until(async () => (await chip.count()) === 0),
    'draw: the drag ended — « Toute l’évolution » gone from the options bar',
  );
  check(
    await both('Début 1, Fin 10'),
    `draw: the whole evolutions moved — no step added (${await marks(app, 0)} / ${await marks(app, 1)})`,
  );
  await toFrame(app, 1);
  await p.page.waitForTimeout(800);
  const moved = await look();
  check(
    moved.every((x, i) => differ(start[i], x) > 20),
    `draw: on the Début both moved too (${moved.map((x, i) => differ(start[i], x))})`,
  );
  await shot(p.page, '79e-draw-whole-motion');
  await toHome(p);
}
