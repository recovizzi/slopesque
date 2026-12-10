// Dessin, the strip of frames: the scope at the top of its « ⋯ » with its badge, a new layer visible on the scope, the
// strip at the keyboard (←, →, Début, Fin, Maj+←), « Enchaîner » on an evolution (10 more frames, on the new Fin
// « ‹ Précédent | Fin ◆ »).
import { check, shot, until } from '../lib.mjs';
import { scopeTo } from './animation.mjs';
import { evolvedRectangle } from './motion.mjs';
import { rectangle } from './layers-panel.mjs';
import { animatedProject, counter, layerNames, strip, toHome } from './setup.mjs';

/** An animation of 5 frames (« Page vide », Animation, « Dupliquer » four times). */
export async function fiveFrames(p) {
  const f = p.frame,
    app = await animatedProject(p);
  for (let i = 0; i < 4; i++) {
    await strip(app).getByRole('button', { name: 'Actions sur les images' }).click();
    await f.getByRole('menuitem', { name: /^Dupliquer/ }).click();
    await p.page.waitForTimeout(150);
  }
  await until(async () => (await counter(app)).endsWith('/ 5'));
  return app;
}

export async function scopeAndKeys(p) {
  const app = await fiveFrames(p);
  const cell = n => strip(app).locator(`.draw-frame[aria-label^="Image ${n},"]`);
  const badge = strip(app).getByRole('note', { name: /^Portée/ });
  check((await badge.count()) === 0, 'draw: scope « Sélection » (the default) — no badge');
  await cell(3).click();
  await scopeTo(p, app, 'Image');
  check(
    await until(async () => (await badge.getAttribute('aria-label')) === 'Portée : Image'),
    'draw: « Appliquer à : Image » chosen in the strip’s « ⋯ » — the badge says it',
  );
  await shot(p.page, '80b-draw-scope-badge');
  await rectangle(p, app);
  const row = app.locator('.draw-layer').first();
  const ends = async () =>
    [
      await row.getByRole('button', { name: /^Première image du calque/ }).getAttribute('aria-label'),
      await row.getByRole('button', { name: /^Dernière image du calque/ }).getAttribute('aria-label'),
    ].map(t => t?.split(': ')[1]);
  check(
    await until(async () => (await ends()).join('-') === '3-3'),
    `draw: a rectangle drawn with the scope « Image » is visible on frame 3 only (${(await ends()).join(' → ')})`,
  );
  await scopeTo(p, app, 'Sélection');
  check(await until(async () => (await badge.count()) === 0), 'draw: back to « Sélection » — the badge is gone');

  // the strip at the keyboard: the focus on the current frame, ← → Début Fin, Maj+← extends the selection
  const before = await layerNames(app);
  await cell(3).click();
  await p.page.keyboard.press('ArrowRight');
  check(
    await until(async () => (await counter(app)) === '4 / 5'),
    `draw: → in the strip — frame 4 (${await counter(app)})`,
  );
  const ring = await strip(app)
    .locator('.draw-frame:focus-visible')
    .evaluate(el => getComputedStyle(el).outlineStyle)
    .catch(() => 'none');
  check(ring === 'solid', `draw: the focused frame has its ring (${ring})`);
  await p.page.keyboard.press('Home');
  check(await until(async () => (await counter(app)) === '1 / 5'), `draw: Début — frame 1 (${await counter(app)})`);
  await p.page.keyboard.press('End');
  check(await until(async () => (await counter(app)) === '5 / 5'), `draw: Fin — frame 5 (${await counter(app)})`);
  await p.page.keyboard.press('Shift+ArrowLeft');
  const info = () => strip(app).locator('.draw-strip-info b').innerText();
  check(
    await until(async () => (await info()).includes('4') && (await info()).includes('5')),
    `draw: Maj+← — the selection runs 4 → 5 (${await info()})`,
  );
  check(
    (await ends()).join('-') === '3-3' && (await layerNames(app)).join() === before.join(),
    `draw: the arrows in the strip changed no layer (${(await layerNames(app)).join(', ')})`,
  );
  await shot(p.page, '80c-draw-strip-keys');
  await toHome(p);
}

export async function chain(p) {
  const { app, banner } = await evolvedRectangle(p);
  await banner.getByRole('button', { name: 'Enchaîner une évolution depuis la Fin' }).click();
  const dialog = p.frame.getByRole('dialog', { name: 'Enchaîner une évolution' });
  const count = dialog.getByRole('textbox', { name: 'Longueur du passage' });
  check(
    (await count.inputValue()) === '9',
    `draw: « Enchaîner » proposes the passage before’s 9 frames (${await count.inputValue()})`,
  );
  await count.fill('10');
  check(
    (await dialog.innerText()).includes('10 images ajoutées à la fin de la frise'),
    'draw: …10 frames: the window says they are added at the end of the strip',
  );
  await shot(p.page, '80e-draw-chain-window');
  await dialog.getByRole('button', { name: 'Enchaîner', exact: true }).click();
  const steps = () => banner.getByRole('group', { name: 'Étapes' }).getByRole('button').allInnerTexts();
  check(
    await until(
      async () => (await counter(app)) === '20 / 20' && (await steps()).join(' | ') === '‹ Précédent | Fin ◆',
    ),
    `draw: chained — 20 frames, the editor on the new Fin, the steps ${(await steps()).join(' | ')} (${await counter(app)})`,
  );
  await p.page.keyboard.press('Control+z');
  check(
    await until(async () => (await counter(app)).endsWith('/ 10') && (await steps()).join(' | ') === '◆ Début | Fin ◆'),
    `draw: one Annuler takes the whole passage back (${await counter(app)})`,
  );
  await toHome(p);
}
