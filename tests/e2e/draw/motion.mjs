// The evolution's finer steps (add-draw-motion): a rectangle that evolves — its rotation's sense and
// turns (the banner's « Amorti » menu, each choice a step, Annuler takes the last back), the animated WebP of the
// evolution —, then « Toutes » with « Aller-retour » (the strip: 10 frames become 18, the return added as a third
// step, the last frame the 2nd one's picture again (the loop). And a span handle dragged on the layer's bar.
import { check, shot, until } from '../lib.mjs';
import { scopeTo } from './animation.mjs';
import { animatedWebp, checkWebp } from './webp.mjs';
import {
  animatedProject,
  blank,
  boardArea,
  centre,
  counter,
  differ,
  drag,
  grab,
  strip,
  toHome,
  tool,
} from './setup.mjs';

/** A rectangle drawn on a Sticker page, then « Faire évoluer » (1 s); the editor on the Fin, the rectangle moved 100 px. */
export async function evolvedRectangle(p) {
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
  await p.frame
    .getByRole('dialog', { name: /^(Ajouter des images|Faire évoluer)$/ })
    .getByRole('button', { name: 'Ajouter', exact: true })
    .click();
  const banner = app.getByRole('toolbar', { name: /^Évolution de / });
  await until(async () => (await banner.count()) === 1);
  await app.locator('.draw-editor').focus();
  for (let i = 0; i < 10; i++) await p.page.keyboard.press('Shift+ArrowRight');
  await p.page.waitForTimeout(600);
  return { app, banner };
}

/** The banner's steps as seen, « ‹ Précédent | 3 | Fin ◆ »: the step's name between them only when shown (it stays in
 *  the row, hidden, when the row has no room for it). */
export const stepWords = banner =>
  banner.getByRole('group', { name: 'Étapes' }).evaluate(g =>
    [...g.children]
      .filter(e => e.checkVisibility({ visibilityProperty: true }))
      .map(e => e.textContent)
      .join(' | '),
  );

/** The pressed state of a choice of the open « Amorti » menu, and the turns it shows. */
const menu = frame => ({
  pressed: name =>
    frame
      .getByRole('group', { name: 'Sens' })
      .getByRole('menuitemradio', { name, exact: true })
      .getAttribute('aria-checked'),
  turns: () => frame.getByRole('group', { name: 'Tours' }).locator('output').innerText(),
});

async function rotation(p, app, banner) {
  const open = async () => {
    await banner.getByRole('button', { name: /^Amorti : / }).click();
    await p.frame.getByRole('menu', { name: 'Passage' }).waitFor();
  };
  const close = async () => {
    await banner.getByRole('button', { name: /^Amorti : / }).click();
    await p.frame.getByRole('menu', { name: 'Passage' }).waitFor({ state: 'detached' });
  };
  const m = menu(p.frame);
  await open();
  check(
    (await m.pressed('horaire')) === 'true' && (await m.turns()) === '0',
    `draw: the passage starts clockwise, no extra turn (${await m.turns()})`,
  );
  await p.frame.getByRole('menuitemradio', { name: 'antihoraire' }).click();
  await p.frame.getByRole('menuitem', { name: 'Un tour de plus' }).click();
  await p.frame.getByRole('menuitem', { name: 'Un tour de plus' }).click();
  check(
    (await until(async () => (await m.turns()) === '2')) && (await m.pressed('antihoraire')) === 'true',
    `draw: « antihoraire » and 2 turns chosen (${await m.turns()} turns)`,
  );
  await p.frame.getByRole('menuitem', { name: 'Un tour de moins' }).click();
  check(await until(async () => (await m.turns()) === '1'), 'draw: « Un tour de moins » — 1 turn');
  await close();
  await open();
  check(
    (await m.pressed('antihoraire')) === 'true' && (await m.turns()) === '1',
    'draw: the menu opened again says the same (antihoraire, 1 turn: kept in the document)',
  );
  await close();
  await app.getByRole('button', { name: /^Annuler/ }).click();
  await open();
  check(
    (await until(async () => (await m.turns()) === '2')) && (await m.pressed('antihoraire')) === 'true',
    `draw: Annuler takes the last choice back — 2 turns again, still antihoraire (${await m.turns()})`,
  );
  await close();
}

async function thumb(p, t) {
  await t.scrollIntoViewIfNeeded();
  await p.page.waitForTimeout(400);
  const b = await t.boundingBox();
  return grab(p, { x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) });
}

async function roundTrip(p, app) {
  const scope = p.frame.getByRole('group', { name: 'Appliquer à' });
  const more = strip(app).getByRole('button', { name: 'Actions sur les images' });
  // the selection is one frame: « Aller-retour » asks for two at least
  await more.click();
  const refused = p.frame.getByRole('menuitem', { name: /^Aller-retour/ });
  check(
    (await refused.isDisabled()) || (await refused.getAttribute('aria-disabled')) === 'true',
    'draw: with the scope « Sélection » on one frame, « Aller-retour » is greyed',
  );
  await scope.getByRole('menuitemradio', { name: 'Toutes', exact: true }).click();
  await p.frame.getByRole('menuitem', { name: /^Aller-retour/ }).click();
  check(
    await until(async () => (await counter(app)).endsWith('/ 18')),
    `draw: scope « Toutes » then « Aller-retour » — 18 frames (${await counter(app)})`,
  );
  check(
    await until(async () => (await app.locator('.draw-step-mark').count()) === 3),
    'draw: the evolution now has three steps (Début, 2, Fin: their ◆ on the span bar)',
  );
  // the thumbnails carry their number and delay (a few dozen px differ): a loose bound against a real move
  const thumbs = strip(app).locator('.draw-frame img');
  // under load the strip renders its thumbnails late: wait for all 18, each decoded, before grabbing the last one
  await until(
    async () =>
      (await thumbs.count()) === 18 &&
      (await thumbs.evaluateAll(imgs => imgs.every(i => i.complete && i.naturalWidth > 0))),
  );
  const [second, mid, last] = [
    await thumb(p, thumbs.nth(1)),
    await thumb(p, thumbs.nth(9)),
    await thumb(p, thumbs.last()),
  ];
  check(
    differ(second, last) < 200 && differ(second, mid) > 500,
    `draw: the rectangle goes and comes back — the last frame is the 2nd again (${differ(second, last)} px), the 10th is not (${differ(second, mid)} px)`,
  );
  await shot(p.page, '79c-draw-evolution-roundtrip');
  await more.click();
  await scope.getByRole('menuitemradio', { name: 'Sélection', exact: true }).click();
  await more.click(); // closes it
}

export async function evolutionMore(p) {
  const { app, banner } = await evolvedRectangle(p);
  await rotation(p, app, banner);
  const w = await animatedWebp(p);
  checkWebp(w, 10, 'the evolution');
  await roundTrip(p, app);
  await toHome(p);
}

/** An animated project of 5 frames, a rectangle on it; the span's end handle dragged to the 3rd frame, then Annuler. */
export async function spanHandle(p) {
  const f = p.frame,
    app = await animatedProject(p);
  for (let i = 0; i < 4; i++) {
    await strip(app).getByRole('button', { name: 'Actions sur les images' }).click();
    await f.getByRole('menuitem', { name: /^Dupliquer/ }).click();
    await p.page.waitForTimeout(150);
  }
  check(await until(async () => (await counter(app)).endsWith('/ 5')), `draw: 5 frames (${await counter(app)})`);
  await scopeTo(p, app, 'Toutes'); // a new layer follows the scope: on every frame
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await drag(p, [
    { x: c.x - 60, y: c.y - 30 },
    { x: c.x, y: c.y + 30 },
  ]);
  await tool(app, 'Sélection').click();
  const row = app.locator('.draw-layer').first();
  const end = row.getByRole('button', { name: /^Dernière image du calque : / });
  check(
    await until(async () => (await end.count()) === 1 && (await end.getAttribute('aria-label')).endsWith(': 5')),
    'draw: the layer’s bar has its handles, the last one on frame 5',
  );
  const bar = await row.locator('.draw-span').boundingBox();
  const h = await end.boundingBox();
  const y = h.y + h.height / 2;
  await p.page.mouse.move(h.x + h.width / 2, y);
  await p.page.mouse.down();
  await p.page.mouse.move(bar.x + bar.width * 0.5, y, { steps: 8 });
  await p.page.mouse.up();
  check(
    await until(async () => (await end.getAttribute('aria-label')).endsWith(': 3')),
    `draw: the end handle dragged to the middle — the span ends on frame 3 (${await end.getAttribute('aria-label')})`,
  );
  await app.getByRole('button', { name: /^Annuler/ }).click();
  check(
    await until(async () => (await end.getAttribute('aria-label')).endsWith(': 5')),
    'draw: one Annuler takes the whole drag back (frame 5 again)',
  );
  await scopeTo(p, app, 'Sélection');
  await toHome(p);
}
