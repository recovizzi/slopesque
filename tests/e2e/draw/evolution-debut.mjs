// An evolving layer moved on its « Début » (openspec add-draw-motion design.md § 6.2, spec « Évolution : modifier
// entre deux étapes »: on a step, the edit goes to that step): a rectangle evolves over 1 s, moved on its Fin (the
// evolution goes there), then dragged down on its Début (frame 1): no step added, and frame 5, between the two, is
// computed again from the new Début; one Annuler gives frame 5 back; closed and opened again, the project opens and
// frame 5 is the same.
import { check, shot, until } from '../lib.mjs';
import { rectangle } from './layers-panel.mjs';
import {
  aroundCentre,
  blank,
  boardArea,
  centre,
  counter,
  differ,
  drag,
  emptyHome,
  grab,
  pane,
  rows,
  strip,
  toHome,
} from './setup.mjs';

/** The step marks of the first row, « Début 1, Fin 10 ». */
const marks = app =>
  rows(app)
    .nth(0)
    .getByRole('button', { name: /^Étape / })
    .evaluateAll(es => es.map(e => e.getAttribute('aria-label').replace(/^Étape (\S+) : image /, '$1 ')).join(', '));

const toFrame = (app, n) => strip(app).locator(`.draw-frame[aria-label^="Image ${n},"]`).click();

/** The layer chosen (its row). */
const choose = app => rows(app).nth(0).locator('.draw-layer-pick').click();

/** The layer chosen, then `key` pressed `n` times on the editor (Shift + arrow: 10 px each). */
async function nudge(p, app, key, n) {
  await choose(app);
  await app.locator('.draw-editor').focus();
  for (let i = 0; i < n; i++) await p.page.keyboard.press(key);
}

export async function evolutionDebut(p) {
  const app = await blank(p, 'Sticker');
  await rectangle(p, app);
  await choose(app);
  await rows(app).nth(0).getByRole('button', { name: 'Actions du calque' }).click();
  await p.frame.getByRole('menuitem', { name: 'Faire évoluer' }).click();
  await p.frame
    .getByRole('dialog', { name: /^(Ajouter des images|Faire évoluer)$/ })
    .getByRole('button', { name: 'Ajouter', exact: true })
    .click();
  check(await until(async () => (await counter(app)) === '10 / 10'), 'draw: « Début » — 1 s, the editor on the Fin');
  const area = await aroundCentre(app);
  const look = async n => {
    await toFrame(app, n);
    await p.page.waitForTimeout(700);
    return grab(p, area);
  };

  // on the Fin: moved right, the evolution goes there (no step added)
  await nudge(p, app, 'Shift+ArrowRight', 8);
  check(
    await until(async () => (await marks(app)) === 'Début 1, Fin 10'),
    `draw: moved on the Fin — still « ${await marks(app)} »`,
  );
  const was = await look(5);

  // on the Début: dragged down (one gesture), the Début step moves, frame 5 computed again from it
  await toFrame(app, 1);
  await choose(app);
  await p.page.waitForTimeout(600);
  const c = await centre(boardArea(app));
  const from = { x: Math.round(c.x - 30), y: Math.round(c.y) };
  await drag(p, [from, { x: from.x, y: from.y + 30 }, { x: from.x, y: from.y + 60 }]);
  await p.page.waitForTimeout(400);
  check((await marks(app)) === 'Début 1, Fin 10', `draw: moved on the Début — no step added (${await marks(app)})`);
  const now = await look(5);
  const moved = differ(was, now);
  check(moved > 40, `draw: moved on the Début — frame 5 computed again from the new Début (${moved} px differ)`);
  await shot(p.page, '79f-draw-debut-moved');
  await app.getByRole('button', { name: /^Annuler/ }).click();
  const back = await look(5);
  check(differ(was, back) < 20, `draw: one Annuler — frame 5 as before (${differ(was, back)} px differ)`);
  await app.getByRole('button', { name: /^Rétablir/ }).click();

  // saved, closed and opened again: the project opens, frame 5 as it was left
  await until(async () => (await app.locator('.dw-title').innerText()).includes('Enregistré'), 8000);
  await app.getByRole('button', { name: 'Fermer', exact: true }).click();
  const card = pane(p.frame).locator('.dw-project');
  await until(async () => (await card.count()) === 1, 8000);
  await card.first().getByRole('button').first().click();
  const opened = await until(async () => (await rows(app).count()) === 1, 15000);
  check(opened, 'draw: moved on the Début, saved and closed — the project opens again');
  if (!opened) return emptyHome(p);
  await choose(app);
  const reopened = await look(5);
  check(differ(now, reopened) < 20, `draw: opened again — frame 5 as it was left (${differ(now, reopened)} px differ)`);
  await toHome(p);
}
