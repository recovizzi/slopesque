// The evolution (openspec add-draw-motion, « Évolution : faire évoluer un calque », « le bandeau et les étapes »): a
// rectangle on a still Sticker page, « Faire évoluer » from the layer's « ⋯ », 1 s — the page becomes an animation of 10
// frames, the editor on the « Fin », the banner « ◆ Début | Fin ◆ · Douce ▾ · ✕ » —; on the Fin, the rectangle moved:
// the Début's thumbnail differs from the Fin's; « Ralentit » chosen; « Début » takes the playhead to the first frame;
// ✕ removes the evolution, Annuler brings it back. Three rectangles made to evolve in turn (two from their « ⋯ », one
// from Sélection's options bar): the window « Faire évoluer » asks each time, opening on the last length; the strip
// grows only by what runs past its end. A group of two evolves together, moved on the Fin.
import { check, shot, until } from '../lib.mjs';
import { rectangle } from './layers-panel.mjs';
import { blank, boardArea, centre, counter, differ, drag, grab, rows, strip, toHome, tool } from './setup.mjs';

export async function evolution(p) {
  const app = await blank(p, 'Sticker');
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await drag(p, [
    { x: c.x - 120, y: c.y - 30 },
    { x: c.x - 60, y: c.y + 30 },
  ]);
  await tool(app, 'Sélection').click();
  await app.getByRole('button', { name: 'Actions du calque' }).first().click();
  await p.frame.getByRole('menuitem', { name: 'Faire évoluer' }).click();
  const asked = p.frame.getByRole('dialog', { name: 'Faire évoluer' });
  check(
    await until(async () => (await asked.count()) === 1),
    'draw: « Faire évoluer » on a still page — the window asks the length',
  );
  await asked.getByRole('button', { name: 'Faire évoluer', exact: true }).click();
  const banner = app.getByRole('toolbar', { name: /^Évolution de / });
  check(
    await until(async () => (await banner.count()) === 1),
    'draw: « Faire évoluer » on a still page, 1 s — the banner shows',
  );
  check((await counter(app)) === '10 / 10', `draw: an animation of 10 frames, on the Fin (${await counter(app)})`);
  const steps = banner.getByRole('group', { name: 'Étapes' });
  check(
    (await steps.getByRole('button', { name: 'Fin ◆' }).getAttribute('aria-pressed')) === 'true',
    'draw: « Fin ◆ » pressed',
  );

  // on the Fin, the rectangle moved 100 px to the right (by the keys: the board was fitted again when the strip came):
  // the Fin's thumbnail changes, the Début's does not (the frames are computed)
  const thumbs = strip(app).locator('.draw-frame img');
  const thumb = async t => {
    await t.scrollIntoViewIfNeeded();
    await p.page.waitForTimeout(400);
    const b = await t.boundingBox();
    return grab(p, {
      x: Math.round(b.x),
      y: Math.round(b.y),
      width: Math.round(b.width),
      height: Math.round(b.height),
    });
  };
  const [start0, end0] = [await thumb(thumbs.first()), await thumb(thumbs.last())];
  await app.locator('.draw-editor').focus();
  for (let i = 0; i < 10; i++) await p.page.keyboard.press('Shift+ArrowRight');
  check(
    await until(async () => (await banner.count()) === 1),
    'draw: moved on the Fin — still chosen, the banner stays',
  );
  await p.page.waitForTimeout(800);
  const [start1, end1] = [await thumb(thumbs.first()), await thumb(thumbs.last())];
  check(
    differ(end0, end1) > 20 && differ(start0, start1) < 20,
    'draw: the Fin’s thumbnail follows the move, the Début’s stays (the frames are computed)',
  );
  await shot(p.page, '79a-draw-evolution-end');

  await banner.getByRole('button', { name: /^Amorti : / }).click();
  await p.frame.getByRole('menuitemradio', { name: 'Ralentit' }).click();
  check(
    await until(async () => (await banner.getByRole('button', { name: 'Amorti : Ralentit' }).count()) === 1),
    'draw: « Ralentit » chosen — the banner says it',
  );
  await steps.getByRole('button', { name: '◆ Début' }).click();
  check(
    await until(async () => (await counter(app)) === '1 / 10'),
    `draw: « Début » takes the playhead to the first frame (${await counter(app)})`,
  );
  await banner.getByRole('button', { name: /^Supprimer l’évolution/ }).click();
  check(await until(async () => (await banner.count()) === 0), 'draw: ✕ — the evolution gone, the banner too');
  await app.getByRole('button', { name: /^Annuler/ }).click();
  check(await until(async () => (await banner.count()) === 1), 'draw: Annuler brings the evolution back');
  await toHome(p);
}

/** « Faire évoluer » asked on a layer, from its « ⋯ » or from Sélection's options bar: the window opens. */
async function askEvolve(p, app, row, how, by = 'menu') {
  if (by === 'menu') {
    await rows(app).nth(row).getByRole('button', { name: 'Actions du calque' }).click();
    await p.frame.getByRole('menuitem', { name: 'Faire évoluer' }).click();
  } else {
    await rows(app).nth(row).locator('.draw-layer-pick').click();
    await app.getByRole('button', { name: 'Faire évoluer' }).click();
  }
  const w = p.frame.getByRole('dialog', { name: 'Faire évoluer' });
  check(
    await until(async () => (await w.count()) === 1),
    `draw: « Faire évoluer » ${how} — the window asks the length`,
  );
  return w;
}

/** The window answered: `value` written (null: as it opened, `opened`), it says `words`, then « Faire évoluer ». */
async function answer(w, { opened, value = null, words, how }) {
  const field = w.getByRole('textbox', { name: /^Durée de l’évolution/ });
  const was = await field.inputValue();
  if (value !== null) await field.fill(value);
  check(
    was === opened && (await until(async () => (await w.getByText(words, { exact: true }).count()) === 1)),
    `draw: ${how} — the window opens on « ${was} », then says « ${words} »`,
  );
  await w.getByRole('button', { name: 'Faire évoluer' }).click();
}

/** The step marks of a row, « Début 1, Fin 10 ». */
const marks = (app, row) =>
  rows(app)
    .nth(row)
    .getByRole('button', { name: /^Étape / })
    .evaluateAll(es => es.map(e => e.getAttribute('aria-label').replace(/^Étape (\S+) : image /, '$1 ')).join(', '));

/** Where the editor stands and how long the strip is, then the row's steps. */
async function landed(p, app, { at, row, steps, how }) {
  const n = () => strip(app).locator('.draw-frame').count();
  check(
    await until(async () => (await counter(app)) === at && (await marks(app, row)) === steps),
    `draw: ${how} — ${at}, ${await n()} frames; steps ${await marks(app, row)}`,
  );
  check((await p.frame.getByRole('dialog').count()) === 0, `draw: ${how} — the window closed`);
}

export async function evolveEach(p) {
  const app = await blank(p, 'Sticker');
  for (const dx of [-150, 0, 150]) await rectangle(p, app, dx);
  let w = await askEvolve(p, app, 0, 'on a still page');
  await answer(w, {
    opened: '1',
    words: 'Images 1 → 10 : le dessin devient une animation',
    how: 'the first rectangle, 1 s',
  });
  await landed(p, app, { at: '10 / 10', row: 0, steps: 'Début 1, Fin 10', how: 'the first: an animation of 10' });
  w = await askEvolve(p, app, 1, 'on the second, from the Fin');
  await answer(w, {
    opened: '1',
    value: '0,5',
    words: 'Images 10 → 14 : 4 images ajoutées à la fin de la frise',
    how: 'the second, 0,5 s from frame 10',
  });
  await landed(p, app, { at: '14 / 14', row: 1, steps: 'Début 10, Fin 14', how: 'the second: 4 frames added' });
  await strip(app).locator('.draw-frame[aria-label^="Image 1,"]').click();
  w = await askEvolve(p, app, 2, 'on the third, by Sélection’s options bar, from frame 1', 'bar');
  await answer(w, { opened: '0,5', words: 'Images 1 → 5', how: 'the third, the last length again' });
  await landed(p, app, { at: '5 / 14', row: 2, steps: 'Début 1, Fin 5', how: 'the third: no frame added' });
  await shot(p.page, '79b-draw-evolve-each');
  await toHome(p);
}

/** Two rectangles chosen evolve together, one Annuler takes both back; moved on the Fin, both move, not on the Début;
 *  one of them evolving, « Faire évoluer » on both is greyed, naming it. */
export async function evolveGroup(p) {
  const app = await blank(p, 'Sticker');
  for (const dx of [-150, 150]) await rectangle(p, app, dx);
  await rows(app).nth(0).locator('.draw-layer-pick').click();
  await rows(app)
    .nth(1)
    .locator('.draw-layer-pick')
    .click({ modifiers: ['Control'] });
  const w = await askEvolve(p, app, 1, 'on two rectangles chosen');
  check(
    (await w.getByText('Le dessin devient une animation, pour les 2 calques choisis.').count()) === 1,
    'draw: the window says it is for the 2 layers chosen',
  );
  await answer(w, { opened: '1', words: 'Images 1 → 10 : le dessin devient une animation', how: 'the group, 1 s' });
  await landed(p, app, { at: '10 / 10', row: 0, steps: 'Début 1, Fin 10', how: 'the group: the first' });
  check((await marks(app, 1)) === 'Début 1, Fin 10', `draw: the group: the second the same (${await marks(app, 1)})`);
  const both = async want => (await marks(app, 0)) === want && (await marks(app, 1)) === want;
  await app.getByRole('button', { name: /^Annuler/ }).click();
  check(await until(() => both('')), 'draw: one Annuler takes both evolutions back');
  await app.getByRole('button', { name: /^Rétablir/ }).click();
  check(await until(() => both('Début 1, Fin 10')), 'draw: Rétablir brings both back');
  await strip(app).locator('.draw-frame[aria-label^="Image 10,"]').click();
  await rows(app).nth(0).locator('.draw-layer-pick').click();
  await rows(app)
    .nth(1)
    .locator('.draw-layer-pick')
    .click({ modifiers: ['Control'] });
  check(await until(async () => (await counter(app)) === '10 / 10'), 'draw: back on the Fin, the two chosen');

  // on the Fin, the two moved right together: each one's place changes on the Fin, and not on the Début
  await p.page.waitForTimeout(600);
  const c = await centre(boardArea(app));
  const places = [-150, 150].map(dx => ({
    x: Math.round(c.x - 70 + dx),
    y: Math.round(c.y - 40),
    width: 80,
    height: 80,
  }));
  const look = () => Promise.all(places.map(r => grab(p, r)));
  const before = await look();
  await app.locator('.draw-editor').focus();
  for (let i = 0; i < 10; i++) await p.page.keyboard.press('Shift+ArrowRight');
  await p.page.waitForTimeout(800);
  const moved = await look();
  check(
    moved.every((m, i) => differ(before[i], m) > 20),
    `draw: the group moved on the Fin — both rectangles left their place (${moved.map((m, i) => differ(before[i], m))})`,
  );
  await strip(app).locator('.draw-frame[aria-label^="Image 1,"]').click();
  await p.page.waitForTimeout(800);
  const start = await look();
  check(
    start.every((x, i) => differ(before[i], x) < 40),
    `draw: on the Début both are where they were (${start.map((x, i) => differ(before[i], x))})`,
  );

  // the first one's evolution removed (its banner's ✕): the two together greyed, the reason naming the second
  await rows(app).nth(0).locator('.draw-layer-pick').click();
  await app
    .getByRole('toolbar', { name: /^Évolution de / })
    .getByRole('button', { name: /^Supprimer l’évolution/ })
    .click();
  check(await until(async () => (await marks(app, 0)) === ''), 'draw: ✕ — the first one evolves no more');
  const name = (
    await rows(app)
      .nth(1)
      .locator('.draw-layer-name')
      .evaluate(e => e.firstChild.textContent)
  ).trim();
  await rows(app)
    .nth(1)
    .locator('.draw-layer-pick')
    .click({ modifiers: ['Control'] });
  await rows(app).nth(1).getByRole('button', { name: 'Actions du calque' }).click();
  const item = p.frame.getByRole('menuitem', { name: 'Faire évoluer' });
  const tip = await item.getAttribute('data-tip');
  check(
    (await item.getAttribute('aria-disabled')) === 'true' && tip === `Évolue déjà : ${name}`,
    `draw: the second evolving — « Faire évoluer » on both greyed (${tip})`,
  );
  await p.page.keyboard.press('Escape');
  await shot(p.page, '79c-draw-evolve-group');
  await toHome(p);
}
