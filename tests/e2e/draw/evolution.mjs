// The evolution (openspec add-draw-motion, « Évolution : faire évoluer un calque », « le bandeau et les étapes »): a
// rectangle on a still Sticker page, « Faire évoluer » from the layer's « ⋯ » — the page becomes an animation of 10
// frames, the editor on the « Fin », the banner « ◆ Début | Fin ◆ · Douce ▾ · ✕ » —; on the Fin, the rectangle moved:
// the Début's thumbnail differs from the Fin's; « Ralentit » chosen; « Début » takes the playhead to the first frame;
// ✕ removes the evolution, Annuler brings it back. Three rectangles made to evolve in turn (two from their « ⋯ », one
// from Sélection's options bar): the still page gets its 10 frames once, the others reuse them, nothing asked.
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
  const banner = app.getByRole('toolbar', { name: /^Évolution de / });
  check(
    await until(async () => (await banner.count()) === 1),
    'draw: « Faire évoluer » on a still page — the banner shows',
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

export async function evolveEach(p) {
  const app = await blank(p, 'Sticker');
  for (const dx of [-150, 0, 150]) await rectangle(p, app, dx);
  const asked = p.frame.getByRole('dialog', { name: 'Ajouter des images' });
  const frames = () => strip(app).locator('.draw-frame').count();
  const steps = row =>
    rows(app)
      .nth(row)
      .getByRole('button', { name: /^Étape / });
  const evolved = async (row, how) => {
    check(
      await until(async () => (await counter(app)) === '10 / 10' && (await steps(row).count()) === 2),
      `draw: « Faire évoluer » ${how} — on the Fin, 10 / 10 (${await counter(app)})`,
    );
    await p.page.waitForTimeout(300);
    const marks = await steps(row).evaluateAll(es => es.map(e => e.getAttribute('aria-label')).join(', '));
    check(
      (await frames()) === 10 && (await asked.count()) === 0 && marks === 'Étape Début : image 1, Étape Fin : image 10',
      `draw: « Faire évoluer » ${how} — the same 10 frames, nothing asked (${await frames()} frames; ${marks})`,
    );
  };
  await rows(app).nth(0).getByRole('button', { name: 'Actions du calque' }).click();
  await p.frame.getByRole('menuitem', { name: 'Faire évoluer' }).click();
  await evolved(0, 'on the first rectangle (the still page animated)');
  await rows(app).nth(1).getByRole('button', { name: 'Actions du calque' }).click();
  await p.frame.getByRole('menuitem', { name: 'Faire évoluer' }).click();
  await evolved(1, 'on the second, from the Fin, by its « ⋯ »');
  await rows(app).nth(2).locator('.draw-layer-pick').click();
  await app.getByRole('button', { name: 'Faire évoluer' }).click();
  await evolved(2, 'on the third, by Sélection’s options bar');
  await shot(p.page, '79b-draw-evolve-each');
  await toHome(p);
}
