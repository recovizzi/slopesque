// The compositions' finer steps (add-draw-motion tasks 9.2 and 9.3): three nested levels, the fourth greyed with its
// reason, Annuler that goes up a level, Échap up to the project; a rectangle that evolves inside a composition and its
// animated WebP; ten rectangles made one composition and copied until the project's 40 layers say stop, then two of
// the compositions mixed into one animated layer that no longer reopens.
import { check, shot, until } from '../lib.mjs';
import { animatedWebp, checkWebp } from './webp.mjs';
import { blank, boardArea, centre, drag, layerNames, pane, tool, toHome } from './setup.mjs';

const trail = app => app.getByRole('navigation', { name: 'Niveaux' });
const depth = async app => ((await trail(app).count()) ? await trail(app).locator('li').count() : 1);
const rows = app => app.locator('.draw-layer');
const asks = p => p.frame.getByRole('alertdialog').or(p.frame.getByRole('dialog'));

/** The « ⋯ » of the row `row`, the entry `name` clicked. */
async function act(p, app, row, name) {
  await rows(app).nth(row).getByRole('button', { name: 'Actions du calque' }).click();
  await p.frame.getByRole('menuitem', { name }).click();
}

/** « Animer ce calque » on the first row of the open level (« Réduire à 800 px » taken when it is offered). */
async function animate(p, app) {
  await rows(app).first().locator('.draw-layer-pick').click();
  await act(p, app, 0, 'Animer ce calque');
  const reduce = app.getByRole('button', { name: 'Réduire à 800 px' });
  if (await until(async () => (await reduce.count()) === 1, 1500)) await reduce.click();
}

async function rectangle(p, app, dx = 0) {
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await drag(p, [
    { x: c.x - 80 + dx, y: c.y - 40 },
    { x: c.x - 20 + dx, y: c.y + 20 },
  ]);
  await tool(app, 'Sélection').click();
}

async function levels(p) {
  const app = await blank(p, 'Sticker');
  await rectangle(p, app);
  await until(async () => (await rows(app).count()) === 1);
  for (const n of [2, 3, 4]) {
    await animate(p, app);
    check(
      await until(async () => (await depth(app)) === n),
      `draw: « Animer ce calque » — the breadcrumb has ${n} levels (${(await trail(app).innerText()).replace(/\s+/g, ' ')})`,
    );
  }
  await rows(app).first().locator('.draw-layer-pick').click();
  await rows(app).first().getByRole('button', { name: 'Actions du calque' }).click();
  const item = p.frame.getByRole('menuitem', { name: 'Animer ce calque' });
  const why = (await item.getAttribute('data-tip')) ?? (await item.getAttribute('title')) ?? (await item.innerText());
  check(
    (await item.isDisabled()) || (await item.getAttribute('aria-disabled')) === 'true',
    'draw: on the third level, « Animer ce calque » is greyed',
  );
  check(why.includes('3 niveaux de composition au plus'), `draw: …with its reason (${why})`);
  await shot(p.page, '79d-draw-comp-fourth-level');
  await rows(app).first().getByRole('button', { name: 'Actions du calque' }).click(); // closes the menu

  // Annuler undoes the last composition: the editor goes up to the level it was made in
  await app.getByRole('button', { name: /^Annuler/ }).click();
  check(
    await until(async () => (await depth(app)) === 3),
    `draw: Annuler takes the third composition back — up to the second level (${await depth(app)} levels)`,
  );
  await app.getByRole('button', { name: /^Rétablir/ }).click();
  check(
    await until(async () => (await rows(app).first().locator('.draw-comp-badge').count()) === 1),
    'draw: Rétablir brings it back',
  );
  for (let n = await depth(app); n > 1; n = await depth(app)) {
    await p.page.mouse.click((await centre(boardArea(app))).x + 150, (await centre(boardArea(app))).y + 150);
    await p.page.keyboard.press('Escape');
    check(await until(async () => (await depth(app)) === n - 1), `draw: Échap goes up a level (${n} → ${n - 1})`);
  }
  await toHome(p);
}

/** A rectangle that moves inside a composition: the project plays it, exported as an animated WebP. */
async function moving(p) {
  const app = await blank(p, 'Sticker');
  await rectangle(p, app);
  await animate(p, app);
  await until(async () => (await depth(app)) === 2);
  await rows(app).first().locator('.draw-layer-pick').click();
  await act(p, app, 0, 'Faire évoluer');
  // the composition's strip has one frame: « Ajouter des images » asks for the evolution's
  await asks(p).getByRole('button', { name: 'Ajouter', exact: true }).click();
  await app.getByRole('toolbar', { name: /^Évolution de / }).waitFor();
  await app.locator('.draw-editor').focus();
  for (let i = 0; i < 10; i++) await p.page.keyboard.press('Shift+ArrowRight');
  await p.page.waitForTimeout(500);
  await trail(app).getByRole('button', { name: 'Appliquer' }).click();
  check(await until(async () => (await depth(app)) === 1), 'draw: « ✓ Appliquer » — back to the project');
  const w = await animatedWebp(p);
  checkWebp(w, w.frames, 'the composition');
  check(w.frames >= 2, `draw: the composition makes the project an animation (${w.frames} frames)`);
  await toHome(p);
}

/** Ten rectangles, one composition of them, copied: the project allows 40 layers in all. */
async function limit(p) {
  const app = await blank(p, 'Sticker');
  for (let i = 0; i < 10; i++) {
    await rectangle(p, app, (i % 5) * 14);
    await until(async () => (await rows(app).count()) === i + 1);
  }
  await rows(app).first().locator('.draw-layer-pick').click();
  for (let i = 1; i < 10; i++)
    await rows(app)
      .nth(i)
      .locator('.draw-layer-pick')
      .click({ modifiers: ['Control'] });
  await act(p, app, 0, 'Animer ensemble');
  const reduce = app.getByRole('button', { name: 'Réduire à 800 px' });
  if (await until(async () => (await reduce.count()) === 1, 1500)) await reduce.click();
  await until(async () => (await depth(app)) === 2);
  check((await rows(app).count()) === 10, `draw: the composition holds the 10 rectangles (${await rows(app).count()})`);
  // one of them moves, so the composition varies in time (what « Mixer en une animation » is for)
  await rows(app).first().locator('.draw-layer-pick').click();
  await act(p, app, 0, 'Faire évoluer');
  await asks(p).getByRole('button', { name: 'Ajouter', exact: true }).click();
  await app.locator('.draw-editor').focus();
  for (let i = 0; i < 6; i++) await p.page.keyboard.press('Shift+ArrowRight');
  await p.page.waitForTimeout(500);
  await trail(app).getByRole('button', { name: 'Appliquer' }).click();
  await until(async () => (await depth(app)) === 1);
  const note = p.frame.getByRole('status').filter({ hasText: 'calques au plus' });
  for (let i = 0; i < 3 && !(await note.count()); i++) {
    await rows(app).first().locator('.draw-layer-pick').click();
    await act(p, app, 0, 'Dupliquer');
    await p.page.waitForTimeout(500);
  }
  check(await until(async () => (await note.count()) === 1), 'draw: past 40 layers in all, the message appears');
  const said = (await note.first().innerText()).replace(/\s+/g, ' ');
  check(
    said.includes('40 calques au plus dans le projet') && (await rows(app).count()) === 3,
    `draw: « ${said} » — and no fourth composition (${await rows(app).count()} layers at the project's level)`,
  );
  await shot(p.page, '79e-draw-limit-40');
  await note.first().getByRole('button', { name: 'Fermer' }).click();

  // mix two of the compositions: one animated layer, which does not reopen as a composition
  await rows(app).nth(0).locator('.draw-layer-pick').click();
  await rows(app)
    .nth(1)
    .locator('.draw-layer-pick')
    .click({ modifiers: ['Control'] });
  await act(p, app, 0, 'Mixer en une animation');
  const ask = asks(p);
  await ask.waitFor({ timeout: 10000 });
  check(
    (await ask.innerText()).includes('Les compositions mixées ne pourront plus être rouvertes'),
    'draw: « Mixer en une animation ? » says the compositions can no longer be reopened',
  );
  await ask.getByRole('button', { name: 'Mixer', exact: true }).click();
  check(
    await until(async () => (await rows(app).count()) === 2, 40000),
    `draw: the two compositions are one layer (${(await layerNames(app)).join()})`,
  );
  await rows(app).first().getByRole('button', { name: 'Actions du calque' }).click();
  check(
    (await p.frame.getByRole('menuitem', { name: 'Ouvrir la composition' }).count()) === 0,
    'draw: the mixed layer’s menu has no « Ouvrir la composition »',
  );
  await rows(app).first().getByRole('button', { name: 'Actions du calque' }).click(); // closes the menu
  await toHome(p);
}

export async function nested(p) {
  await levels(p);
  await moving(p);
  await limit(p);
  await pane(p.frame).locator('.dw-home').waitFor();
}
