// The retours of 2026-12-06 (2), round 5 (openspec add-draw-motion M16, décisions 22 to 26): the scope « Image |
// Sélection | Toutes » a segmented choice at the top of the strip's « ⋯ » (read, switched, inside a 360 px panel); a
// layer's « ⋯ » in titled sections; the chosen layer keeps the grab under a bigger one (on the project and inside a
// composition), a press outside it back to the top-most; an evolution's length in seconds or images (« Ajouter des
// images », « Enchaîner »: the unit switched, the value converted, the rate beside it); the banner on one row, wider
// than the free area, inside the editor at 360 px; Échap on the banner's menu closes the menu only.
import { check, shot, until } from '../lib.mjs';
import { blank, boardArea, centre, differ, drag, grab, openApp, pane, tool, toHome } from './setup.mjs';

const strip = app => app.getByRole('region', { name: 'Frise des images' });
const rows = app => app.locator('.draw-layer');
const trail = app => app.getByRole('navigation', { name: 'Niveaux' });
const bannerOf = app => app.getByRole('toolbar', { name: /^Évolution de / });

/** « Page vide », Animation: one frame, the strip shown. */
async function animated(p) {
  const f = p.frame,
    app = pane(f);
  await app.getByRole('button', { name: /^Page vide/ }).click();
  await f.getByRole('dialog').getByRole('switch', { name: 'Animation' }).click();
  await f.getByRole('dialog').getByRole('button', { name: 'Créer', exact: true }).click();
  await strip(app).waitFor({ timeout: 15000 });
  await p.page.waitForTimeout(500);
  return app;
}

/** A drag from (x0, y0) to (x1, y1) around `c` (« Formes »: a square). */
const box = (p, c, x0, y0, x1, y1) =>
  drag(p, [
    { x: c.x + x0, y: c.y + y0 },
    { x: c.x + x1, y: c.y + y1 },
  ]);

/** The box `inner` inside `outer` (a pixel of rounding allowed). */
const inside = (inner, outer) =>
  inner.x >= outer.x - 1 &&
  inner.y >= outer.y - 1 &&
  inner.x + inner.width <= outer.x + outer.width + 1 &&
  inner.y + inner.height <= outer.y + outer.height + 1;

/** Point 1: the scope, a segmented choice — the chosen one checked, a click switches it, the menu stays open. */
export async function scopeChoice(p, label = '') {
  const app = await animated(p);
  await strip(app).getByRole('button', { name: 'Actions sur les images' }).click();
  const scope = p.frame.getByRole('group', { name: 'Appliquer à' });
  const choice = name => scope.getByRole('menuitemradio', { name, exact: true });
  const checked = async () => {
    for (const name of ['Image', 'Sélection', 'Toutes'])
      if ((await choice(name).getAttribute('aria-checked')) === 'true') return name;
    return null;
  };
  check(
    (await scope.getByRole('menuitemradio').count()) === 3 && (await checked()) === 'Sélection',
    `draw${label}: the scope at the top of the strip’s « ⋯ » — three choices, « Sélection » checked (${await checked()})`,
  );
  await choice('Toutes').click();
  check(
    (await until(async () => (await checked()) === 'Toutes')) && (await scope.count()) === 1,
    `draw${label}: a click on « Toutes » checks it, the menu stays open (${await checked()})`,
  );
  const box = await scope.boundingBox();
  const editor = await app.locator('.draw-editor').boundingBox();
  const tops = new Set(
    await Promise.all(['Image', 'Sélection', 'Toutes'].map(async n => Math.round((await choice(n).boundingBox()).y))),
  );
  check(
    inside(box, editor) && tops.size === 1,
    `draw${label}: the segmented scope on one row inside the editor (${Math.round(box.width)}×${Math.round(box.height)})`,
  );
  await shot(p.page, `81a-draw-scope-segmented${label ? '-narrow' : ''}`);
  await choice('Sélection').click();
  await p.page.keyboard.press('Escape');
  await toHome(p);
}

/** Point 2: a layer's « ⋯ » in titled sections (a rectangle: Édition, Animation, Calque; no Lecture). */
export async function layerSections(p) {
  const app = await animated(p);
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await box(p, c, -40, -40, 40, 40);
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
  await box(p, c, -20, -20, 20, 20);
  await box(p, c, -70, -70, 70, 70);
  await tool(app, 'Sélection').click();
  return c;
}

/** Point 3: the small one chosen in the list, dragged under the big one — it moves, the big one stays; a press outside
 *  it, on the big one, chooses the big one (the top-most again). */
async function grabUnder(p, app, where) {
  const before = await rows(app).count();
  const c = await smallUnderBig(p, app);
  await until(async () => (await rows(app).count()) === before + 2);
  await rows(app).nth(1).locator('.draw-layer-pick').click(); // the small one: under the big one in the list
  const right = { x: Math.round(c.x + 95), y: Math.round(c.y - 25), width: 80, height: 50 };
  const left = { x: Math.round(c.x - 66), y: Math.round(c.y - 25), width: 30, height: 50 };
  const [r0, l0] = [await grab(p, right), await grab(p, left)];
  // the project saved first: a drag across the moment it saves is lost (as without this round's rule)
  await until(async () => (await app.locator('.dw-title-state').innerText()).includes('Enregistré'), 8000);
  await p.page.mouse.click(c.x + 5, c.y + 5); // inside it, under the big one: it stays chosen
  const chosen = async () => (await rows(app).nth(1).getAttribute('class')).includes('is-on');
  check(
    await until(async () => await chosen()),
    `draw${where}: a click inside the chosen square, under the big one, keeps it chosen`,
  );
  await box(p, c, 0, 0, 140, 0);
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
  await box(p, c, 60, 60, 90, 90);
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
}

/** Point 4: « Ajouter des images » and « Enchaîner » ask a length in s or images, the unit switched with a click. */
export async function lengthUnits(p) {
  const app = await animated(p);
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await box(p, c, -40, -20, 0, 20);
  await tool(app, 'Sélection').click();
  await rows(app).first().getByRole('button', { name: 'Actions du calque' }).click();
  await p.frame.getByRole('menuitem', { name: 'Faire évoluer' }).click();
  let dialog = p.frame.getByRole('dialog', { name: 'Ajouter des images' });
  let field = dialog.getByRole('textbox', { name: 'Durée de l’évolution' });
  const aside = d => d.locator('.unit-input-aside').innerText();
  check(
    (await until(async () => (await field.count()) === 1)) &&
      (await field.inputValue()) === '1' &&
      (await aside(dialog)) === '10 images/s',
    `draw: « Ajouter des images » asks 1 s, « 10 images/s » beside it (${await field.inputValue()}, ${await aside(dialog)})`,
  );
  await dialog.getByRole('button', { name: /^Unité : s/ }).click();
  check(
    (await field.inputValue()) === '10' &&
      (await dialog.getByRole('button', { name: /^Unité : images/ }).count()) === 1,
    `draw: the unit clicked — 1 s becomes 10 images (${await field.inputValue()})`,
  );
  await dialog.getByRole('button', { name: '15 images par seconde' }).click();
  await dialog.getByRole('button', { name: /^Unité : images/ }).click();
  check(
    (await field.inputValue()) === '0,67' && (await aside(dialog)) === '15 images/s',
    `draw: at 15 images/s, 10 images back in seconds: 0,67 s (${await field.inputValue()}, ${await aside(dialog)})`,
  );
  await shot(p.page, '81d-draw-length-evolve');
  await field.fill('1');
  await dialog.getByRole('button', { name: 'Ajouter', exact: true }).click();
  const banner = bannerOf(app);
  await until(async () => (await banner.count()) === 1);
  await banner.getByRole('button', { name: 'Enchaîner une évolution depuis la Fin' }).click();
  dialog = p.frame.getByRole('dialog', { name: 'Enchaîner une évolution' });
  field = dialog.getByRole('textbox', { name: 'Longueur du passage' });
  await until(async () => (await field.count()) === 1);
  const n = Number(await field.inputValue());
  check(
    Number.isInteger(n) &&
      n > 1 &&
      (await aside(dialog)) === '15 images/s' &&
      (await dialog.getByRole('group', { name: 'Images par seconde' }).count()) === 0,
    `draw: « Enchaîner » proposes ${n} images, the rate recalled read only (${await aside(dialog)})`,
  );
  await dialog.getByRole('button', { name: /^Unité : images/ }).click();
  const seconds = String(Math.round((n / 15) * 100) / 100).replace('.', ',');
  check((await field.inputValue()) === seconds, `draw: …in seconds: ${seconds} s (${await field.inputValue()})`);
  await shot(p.page, '81e-draw-length-chain');
  await p.page.keyboard.press('Escape');
  await until(async () => (await dialog.count()) === 0);
  await toHome(p);
}

/** A text « 12 » that evolves on an animation, chained once: the widest banner (three steps, the text's mode). */
async function textBanner(p) {
  const app = await animated(p);
  const c = await centre(boardArea(app));
  await tool(app, 'Texte').click();
  await p.page.mouse.click(c.x - 60, c.y);
  await until(() => p.frame.evaluate(() => document.activeElement?.tagName === 'TEXTAREA'), 5000);
  await p.page.keyboard.type('12');
  await p.page.keyboard.press('Escape');
  await tool(app, 'Sélection').click();
  if (await app.locator('.draw-layers-pill').count()) await app.locator('.draw-layers-pill').click();
  await rows(app).first().getByRole('button', { name: 'Actions du calque' }).click();
  await p.frame.getByRole('menuitem', { name: 'Faire évoluer' }).click();
  await p.frame
    .getByRole('dialog', { name: 'Ajouter des images' })
    .getByRole('button', { name: 'Ajouter', exact: true })
    .click();
  const banner = bannerOf(app);
  await until(async () => (await banner.count()) === 1);
  await banner.getByRole('button', { name: 'Enchaîner une évolution depuis la Fin' }).click();
  await p.frame.getByRole('dialog').getByRole('button', { name: 'Enchaîner', exact: true }).click();
  await until(async () => (await banner.getByRole('group', { name: 'Étapes' }).getByRole('button').count()) === 3);
  await p.page.waitForTimeout(500);
  return { app, banner };
}

/** Point 5: the banner on one row (`row`), its content's width (`wide`: wider than the free area, its words in full),
 *  inside the editor; Échap on its menu closes the menu only, a second one deselects, the panel open. */
export async function bannerRow(p, label = '', { row = true, wide = false } = {}) {
  const { app, banner } = await textBanner(p);
  const box = await banner.boundingBox();
  const editor = await app.locator('.draw-editor').boundingBox();
  const free = await boardArea(app).boundingBox();
  const mode = (await banner.getByRole('button', { name: /^Texte : / }).innerText()).trim();
  check(
    (!row || box.height < 52) && inside(box, editor),
    `draw${label}: the banner of a text with three steps ${row ? 'on one row, ' : ''}inside the editor ` +
      `(${Math.round(box.width)}×${Math.round(box.height)}, the free area ${Math.round(free.width)} px wide, « ${mode} »)`,
  );
  if (wide)
    check(
      box.width > free.width && mode.startsWith('Texte : '),
      `draw${label}: …wider than the free area (over the layers’ room), its words in full`,
    );
  await shot(p.page, `81f-draw-banner-row${label.replace(/\W+/g, '-')}`);
  await banner.getByRole('button', { name: /^Amorti : / }).click();
  const menu = p.frame.getByRole('menu', { name: 'Passage' });
  await menu.waitFor();
  await p.page.keyboard.press('Escape');
  await p.page.waitForTimeout(1200); // the panel closes through a message to the page: give it time to show
  check(
    (await menu.count()) === 0 && !p.frame.isDetached() && (await banner.count()) === 1,
    `draw${label}: Échap on the banner’s « Amorti » menu closes the menu only — the layer stays chosen, the panel open`,
  );
  await p.page.keyboard.press('Escape');
  await p.page.waitForTimeout(1200);
  check(
    (await banner.count()) === 0 && !p.frame.isDetached() && (await app.locator('.draw-editor').count()) === 1,
    `draw${label}: a second Échap deselects the text — the banner gone, the panel and the editor open`,
  );
  await toHome(p);
}

/** Points 1 and 5 in other panels: 1200 px (the banner over the layers' room, in full) and 360 px. */
export async function round5Panels(P) {
  const w = await P.open({ w: 1200, h: 620 });
  await openApp(w.frame);
  await bannerRow(w, ' in a 1200 px panel', { wide: true });
  await w.page.close();
  const q = await P.open({ w: 360, h: 620 });
  await openApp(q.frame);
  await scopeChoice(q, ' at 360 px');
  await bannerRow(q, ' at 360 px', { row: false });
  await q.page.close();
}
