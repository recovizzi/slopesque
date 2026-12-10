// Mixing an evolving layer (openspec add-draw-motion decision 38; spec « Composition : mixer et figer », « Animation :
// plages et mixage dans les images »): the two mixes told apart in the layer's « ⋯ » — « Mixer dans l’animation » under
// « Animation », « Mixer en une animation… » under « Calque » —; « Mixer » (Ctrl+E) of an evolving rectangle and a text,
// confirmed (the window says the evolution is kept): one animated layer where the rectangle still travels — the Début
// and the Fin show it at different places, as before the mix —, no banner; « Mixer dans l’animation » of a rectangle
// evolving over frames 3 to 5, from frame 4 alone: drawn into frames 3, 4 and 5 (its label says so), not 1 and 2.
import { check, shot, until } from '../lib.mjs';
import { scopeTo } from './animation.mjs';
import { rectangle } from './layers-panel.mjs';
import { fiveFrames } from './strip-keys.mjs';
import { aroundCentre, boardArea, centre, differ, grab, rows, strip, tool, toHome } from './setup.mjs';

const cell = (app, n) => strip(app).locator(`.draw-frame[aria-label^="Image ${n},"]`);

/** The board around its centre on frame `n`, nothing chosen (no handles; Escape with nothing chosen is the panel's). */
async function boardOn(p, app, n) {
  if ((await app.locator('.draw-layer.is-on').count()) > 0) {
    await app.locator('.draw-editor').focus();
    await p.page.keyboard.press('Escape');
    await until(async () => (await app.locator('.draw-layer.is-on').count()) === 0, 2000);
  }
  await cell(app, n).click();
  await p.page.waitForTimeout(700);
  return grab(p, await aroundCentre(app));
}

/** The rectangle of the top row evolving over the strip's frames `from` → `to`, its Fin moved 100 px right. */
async function evolveTopRow(p, app, from, to) {
  await cell(app, from).click();
  for (let i = from; i < to; i++) await p.page.keyboard.press('Shift+ArrowRight');
  await rows(app).first().getByRole('button', { name: 'Actions du calque' }).click();
  await p.frame.getByRole('menuitem', { name: 'Faire évoluer' }).click();
  await until(async () => (await app.getByRole('toolbar', { name: /^Évolution de / }).count()) === 1);
  await cell(app, to).click();
  await rows(app).first().locator('.draw-layer-pick').click();
  await app.locator('.draw-editor').focus();
  for (let i = 0; i < 10; i++) await p.page.keyboard.press('Shift+ArrowRight');
  await p.page.waitForTimeout(300);
}

/** A text « LOL » written below the board's centre. */
async function lol(p, app) {
  const c = await centre(boardArea(app));
  await tool(app, 'Texte').click();
  await p.page.mouse.click(c.x - 60, c.y + 70);
  await until(() => p.frame.evaluate(() => document.activeElement?.tagName === 'TEXTAREA'), 5000);
  await p.page.keyboard.type('LOL');
  await p.page.keyboard.press('Escape');
  await tool(app, 'Sélection').click();
}

export async function evolutionMix(p) {
  // « Mixer »: an evolving rectangle and a text, on every frame
  let app = await fiveFrames(p);
  await scopeTo(p, app, 'Toutes');
  await lol(p, app);
  await rectangle(p, app);
  await scopeTo(p, app, 'Sélection');
  await evolveTopRow(p, app, 1, 5);
  const before = [await boardOn(p, app, 1), await boardOn(p, app, 5)];
  const count = await rows(app).count();

  await rows(app).nth(0).locator('.draw-layer-pick').click();
  await rows(app)
    .nth(1)
    .locator('.draw-layer-pick')
    .click({ modifiers: ['Control'] });
  await rows(app).nth(0).getByRole('button', { name: 'Actions du calque' }).click();
  const section = name => p.frame.getByRole('menu').getByRole('group', { name });
  const into = section('Animation').getByRole('menuitem', { name: /^Mixer dans l’animation \(/ });
  const mixItem = section('Calque').getByRole('menuitem', { name: /^Mixer en une animation…/ });
  check(
    (await into.count()) === 1 && (await mixItem.count()) === 1,
    `draw: the two mixes apart — « ${await into.textContent()} » under Animation, « ${await mixItem.textContent()} » under Calque`,
  );
  await p.page.keyboard.press('Escape');
  await app.locator('.draw-editor').focus();
  await p.page.keyboard.press('Control+e');
  const ask = p.frame.getByRole('alertdialog');
  const asked = await until(async () => (await ask.count()) === 1, 4000);
  if (!asked) {
    await rows(app).nth(0).getByRole('button', { name: 'Actions du calque' }).click();
    await mixItem.click();
  }
  check(
    await until(async () => /L’évolution sera gardée, figée image par image/.test((await ask.textContent()) ?? '')),
    `draw: « Mixer » (${asked ? 'Ctrl+E' : 'its entry'}) asks « Mixer en une animation ? », saying the evolution is kept`,
  );
  await shot(p.page, '79f-draw-mix-evolution-ask');
  await ask.getByRole('button', { name: 'Mixer', exact: true }).click();
  const banner = app.getByRole('toolbar', { name: /^Évolution de / });
  check(
    await until(async () => (await rows(app).count()) === count - 1, 15000),
    `draw: the rectangle and the text are one animated layer (${await rows(app).count()} rows)`,
  );
  check(
    (await rows(app).first().locator('.draw-layer-name small').innerText()).startsWith('5 images') &&
      (await banner.count()) === 0,
    'draw: the mixed layer is animated (« 5 images »), no evolution banner',
  );
  const after = [await boardOn(p, app, 1), await boardOn(p, app, 5)];
  check(
    differ(after[0], after[1]) > 150,
    `draw: the Début and the Fin of the mix show the rectangle at different places (${differ(after[0], after[1])} px)`,
  );
  check(
    after.every((x, i) => differ(before[i], x) < 400),
    `draw: on the Début and the Fin, the mix shows what they showed (${after.map((x, i) => differ(before[i], x))} px)`,
  );
  await shot(p.page, '79g-draw-mixed-evolution');
  await toHome(p);

  // « Mixer dans l’animation »: a rectangle evolving over frames 3 to 5, from frame 4 alone
  app = await fiveFrames(p);
  const empty = await boardOn(p, app, 1);
  await cell(app, 3).click();
  await rectangle(p, app);
  await evolveTopRow(p, app, 3, 5);
  await cell(app, 4).click();
  await rows(app).first().getByRole('button', { name: 'Actions du calque' }).click();
  const entry = p.frame.getByRole('menuitem', { name: 'Mixer dans l’animation (images 3 → 5)' });
  check(
    await until(async () => (await entry.count()) === 1),
    'draw: from frame 4 alone, the evolving rectangle offers « Mixer dans l’animation (images 3 → 5) »',
  );
  await entry.click();
  check(
    (await until(async () => (await rows(app).count()) === 1)) &&
      (await app.getByRole('group', { name: 'Aussi sur' }).count()) === 0,
    'draw: « Mixer dans l’animation » — the rectangle is out of the list, no « Aussi sur »',
  );
  const frames = [];
  for (const n of [1, 2, 3, 4, 5]) frames.push(differ(empty, await boardOn(p, app, n)));
  check(
    frames[0] < 100 && frames[1] < 100 && frames.slice(2).every(d => d > 150),
    `draw: the rectangle is drawn into frames 3, 4 and 5 only (${frames} px from the empty board)`,
  );
  check(
    differ(await boardOn(p, app, 3), await boardOn(p, app, 5)) > 150,
    'draw: frames 3 and 5 show it at different places — its state of each frame',
  );
  await shot(p.page, '79h-draw-mixed-into-frames');
  await toHome(p);
}
