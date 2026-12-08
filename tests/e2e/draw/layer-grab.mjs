// Dessin, a layer's « ⋯ » in titled sections, and the chosen layer keeping the grab under a bigger one (on the
// project and inside a composition), a press outside it back to the top-most.
import { check, shot, until } from '../lib.mjs';
import { animatedProject, blank, boardArea, centre, differ, dragBox, grab, rows, toHome, tool } from './setup.mjs';

const trail = app => app.getByRole('navigation', { name: 'Niveaux' });

/** A layer's « ⋯ » in titled sections (a rectangle: Édition, Animation, Calque; no Lecture). */
export async function layerSections(p) {
  const app = await animatedProject(p);
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await dragBox(p, c, -40, -40, 40, 40);
  await tool(app, 'Sélection').click();
  await rows(app).first().getByRole('button', { name: 'Actions du calque' }).click();
  const menu = p.frame.getByRole('menu', { name: /^Calque / });
  const titles = await menu.locator('.menu-section-title').allInnerTexts();
  check(
    titles.join(',') === 'Édition,Animation,Calque',
    `draw: the layer’s « ⋯ » in titled sections (${titles.join(', ')})`,
  );
  check(
    (await menu.getByRole('group', { name: 'Animation' }).getByRole('menuitem', { name: 'Faire évoluer' }).count()) ===
      1,
    'draw: « Faire évoluer » under « Animation »',
  );
  await shot(p.page, '81b-draw-layer-sections');
  await p.page.keyboard.press('Escape');
  await toHome(p);
}

/** A small square, then a big one over it (the big one on top); the selection tool. */
async function smallUnderBig(p, app) {
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await dragBox(p, c, -20, -20, 20, 20);
  await dragBox(p, c, -70, -70, 70, 70);
  await tool(app, 'Sélection').click();
  return c;
}

/** the small one chosen in the list, dragged under the big one — it moves, the big one stays; a press outside
 *  it, on the big one, chooses the big one (the top-most again). */
/** Whether each grab began while its project was being saved (the drag right after a change). */
const saving = [];

async function grabUnder(p, app, where) {
  const before = await rows(app).count();
  const c = await smallUnderBig(p, app);
  await until(async () => (await rows(app).count()) === before + 2);
  const right = { x: Math.round(c.x + 95), y: Math.round(c.y - 25), width: 80, height: 50 };
  const left = { x: Math.round(c.x - 66), y: Math.round(c.y - 25), width: 30, height: 50 };
  // the board grabbed BEFORE the press that follows: just after a screenshot, Chrome routes a press for a moment to
  // the page around the panel's frame (the host's element), never to the editor — a test artefact, not a lost drag
  const [r0, l0] = [await grab(p, right), await grab(p, left)];
  await rows(app).nth(1).locator('.draw-layer-pick').click(); // the small one: under the big one in the list
  // no wait for the save: the click and the drag come right after the change, while it is being saved
  saving.push((await app.locator('.dw-title-state').innerText()).includes('Enregistrement'));
  await p.page.mouse.click(c.x + 5, c.y + 5); // inside it, under the big one: it stays chosen
  const chosen = async () => (await rows(app).nth(1).getAttribute('class')).includes('is-on');
  check(
    await until(async () => await chosen()),
    `draw${where}: a click inside the chosen square, under the big one, keeps it chosen`,
  );
  await dragBox(p, c, 0, 0, 140, 0);
  await until(async () => differ(r0, await grab(p, right)) > 300, 3000); // the board drawn again
  const [r1, l1] = [await grab(p, right), await grab(p, left)];
  check(
    differ(r0, r1) > 300 && differ(l0, l1) < 30 && (await chosen()),
    `draw${where}: the small square chosen in the list, dragged from under the big one — it moves out ` +
      `(${differ(r0, r1)} px), the big one stays (${differ(l0, l1)} px)`,
  );
  await shot(p.page, `81c-draw-grab-chosen${where ? '-comp' : ''}`);
  await p.page.mouse.click(c.x - 50, c.y - 50); // on the big one, outside the small one
  check(
    await until(async () => (await rows(app).first().getAttribute('class')).includes('is-on') && !(await chosen())),
    `draw${where}: a press outside the chosen square, on the big one, chooses the big one (top-most again)`,
  );
}

export async function grabChosen(p) {
  let app = await blank(p, 'Sticker');
  await grabUnder(p, app, '');
  await toHome(p);
  // inside a composition: a rectangle made one (« Animer ce calque »), the same in it
  app = await blank(p, 'Sticker');
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await dragBox(p, c, 60, 60, 90, 90);
  await tool(app, 'Sélection').click();
  await rows(app).first().getByRole('button', { name: 'Actions du calque' }).click();
  await p.frame.getByRole('menuitem', { name: 'Animer ce calque' }).click();
  const reduce = app.getByRole('button', { name: 'Réduire à 800 px' });
  if (await until(async () => (await reduce.count()) === 1, 1500)) await reduce.click();
  await until(async () => (await trail(app).count()) === 1);
  await p.page.mouse.click(c.x + 150, c.y - 150); // nothing chosen
  await grabUnder(p, app, ' (in a composition)');
  await trail(app).getByRole('button', { name: 'Appliquer' }).click();
  await toHome(p);
  check(saving.some(Boolean), 'draw: a drag right after a change, while the project is being saved, moves the layer');
}
