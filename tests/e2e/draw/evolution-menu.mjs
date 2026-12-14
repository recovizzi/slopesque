// Dessin, the layer menu's evolution entries (openspec add-draw-motion, « Évolution : le menu du calque »):
// on a three-step evolution (« Enchaîner »), « Supprimer l'étape » greyed on a frame without a step, on the Fin it takes
// the steps to two; « Retirer l'évolution » from the menu leaves the layer without banner at the state of the current
// frame, one Annuler brings it back.
import { check, until } from '../lib.mjs';
import { rectangle } from './layers-panel.mjs';
import { blank, counter, rows, strip, toHome } from './setup.mjs';

const bannerOf = app => app.getByRole('toolbar', { name: /^Évolution de / });
const marks = (app, row) =>
  rows(app)
    .nth(row)
    .getByRole('button', { name: /^Étape / })
    .count();
const goTo = (app, n) => strip(app).locator(`.draw-frame[aria-label^="Image ${n},"]`).click();
const entry = (p, name) => p.frame.getByRole('menuitem', { name });
const open = (app, row = 0) => rows(app).nth(row).getByRole('button', { name: 'Actions du calque' }).click();

/** A rectangle evolving over 10 frames, chained once: steps on the frames 1, 10 and the last; the layer chosen. */
async function threeSteps(p) {
  const app = await blank(p, 'Sticker');
  await rectangle(p, app);
  await open(app);
  await entry(p, 'Faire évoluer').click();
  await p.frame
    .getByRole('dialog', { name: /^(Ajouter des images|Faire évoluer)$/ })
    .getByRole('button', { name: 'Ajouter', exact: true })
    .click();
  const banner = bannerOf(app);
  await until(async () => (await banner.count()) === 1);
  await banner.getByRole('button', { name: 'Enchaîner une évolution depuis la Fin' }).click();
  await p.frame.getByRole('dialog').getByRole('button', { name: 'Enchaîner', exact: true }).click();
  await until(async () => (await marks(app, 0)) === 3);
  await p.page.waitForTimeout(500);
  return { app, banner };
}

export async function evolutionMenu(p) {
  const { app, banner } = await threeSteps(p);
  check((await marks(app, 0)) === 3, `draw: the menu — an evolution of 3 steps (${await marks(app, 0)})`);

  await goTo(app, 5);
  await open(app);
  const remove = entry(p, 'Supprimer l’étape');
  check(
    (await remove.getAttribute('aria-disabled')) === 'true',
    'draw: « Supprimer l’étape » is greyed on a frame without a step',
  );
  await p.page.keyboard.press('Escape');

  await strip(app).locator('.draw-frame').last().click();
  await open(app);
  check((await remove.getAttribute('aria-disabled')) === null, 'draw: « Supprimer l’étape » is offered on the Fin');
  await remove.click();
  check(
    await until(async () => (await marks(app, 0)) === 2),
    `draw: « Supprimer l’étape » on the Fin — 2 steps left (${await marks(app, 0)})`,
  );
  await open(app);
  check(
    (await remove.getAttribute('aria-disabled')) === 'true',
    'draw: « Supprimer l’étape » greyed at 2 steps (Retirer l’évolution instead)',
  );
  await p.page.keyboard.press('Escape');

  await goTo(app, 5);
  await open(app);
  await entry(p, 'Retirer l’évolution').click();
  check(
    await until(async () => (await banner.count()) === 0 && (await marks(app, 0)) === 0),
    'draw: « Retirer l’évolution » from the menu — no banner, no steps',
  );
  check((await counter(app)) !== '', 'draw: the strip is still there after « Retirer l’évolution »');
  await app.getByRole('button', { name: /^Annuler/ }).click();
  check(
    await until(async () => (await banner.count()) === 1 && (await marks(app, 0)) === 2),
    'draw: one Annuler brings the evolution back',
  );
  await toHome(p);
}
