// Dessin, an evolution's banner: its length in seconds or images (« Ajouter des images », « Enchaîner »: the unit
// switched, the value converted, the rate beside it), the banner on one row, wider than the free area, inside the
// editor at 360 px; the step's name between Précédent and Suivant only when the row has room for it (shown in a wide
// panel, never at 360 px); a text's mode on the row in a wide panel, in the « ▾ » menu at 360 px (chosen there with the
// keyboard); Échap on the banner's menu closes the menu only.
import { check, quiet, shot, until } from '../lib.mjs';
import { stepWords } from './motion.mjs';
import { scopeChoice } from './scope-choice.mjs';
import { animatedProject, boardArea, boxWithin, centre, dragBox, openApp, rows, toHome, tool } from './setup.mjs';

const bannerOf = app => app.getByRole('toolbar', { name: /^Évolution de / });

/** « Ajouter des images » (from the current frame, or on a strip's selection) and « Enchaîner » ask a length in s or
 *  images, the unit switched with a click. */
export async function lengthUnits(p) {
  const app = await animatedProject(p);
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await dragBox(p, c, -40, -20, 0, 20);
  await dragBox(p, c, 20, -20, 60, 20);
  await tool(app, 'Sélection').click();
  const aside = d => d.locator('.unit-input-aside').innerText();
  // « Faire évoluer » without a selection: the window, 1 s at 10 per second the first time, the unit switched and
  // back (the window keeps it for the next time); 1 s: the frame there is and 9 added
  await rows(app).first().getByRole('button', { name: 'Actions du calque' }).click();
  await p.frame.getByRole('menuitem', { name: 'Faire évoluer' }).click();
  let dialog = p.frame.getByRole('dialog', { name: /^(Ajouter des images|Faire évoluer)$/ });
  let field = dialog.getByRole('textbox', { name: 'Durée de l’évolution' });
  check(
    (await until(async () => (await field.count()) === 1)) &&
      (await field.inputValue()) === '1' &&
      (await aside(dialog)) === '10 images/s',
    `draw: « Faire évoluer » asks 1 s, « 10 images/s » beside it (${await field.inputValue()}, ${await aside(dialog)})`,
  );
  await dialog.getByRole('button', { name: /^Unité : s/ }).click();
  check(
    (await field.inputValue()) === '10',
    `draw: the unit clicked — 1 s becomes 10 images (${await field.inputValue()})`,
  );
  await dialog.getByRole('button', { name: /^Unité : images/ }).click();
  await dialog.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await until(async () => (await dialog.count()) === 0);
  // « Ajouter des images »: the other rectangle on the strip's frames 4 → 5
  const cell = n =>
    app.getByRole('region', { name: 'Frise des images' }).locator(`.draw-frame[aria-label^="Image ${n},"]`);
  await cell(4).click();
  await p.page.keyboard.press('Shift+ArrowRight');
  await rows(app).nth(1).getByRole('button', { name: 'Actions du calque' }).click();
  await p.frame.getByRole('menuitem', { name: 'Faire évoluer' }).click();
  dialog = p.frame.getByRole('dialog', { name: /^(Ajouter des images|Faire évoluer)$/ });
  field = dialog.getByRole('textbox', { name: 'Durée de l’évolution' });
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
  const app = await animatedProject(p);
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
    .getByRole('dialog', { name: /^(Ajouter des images|Faire évoluer)$/ })
    .getByRole('button', { name: 'Ajouter', exact: true })
    .click();
  const banner = bannerOf(app);
  await until(async () => (await banner.count()) === 1);
  await banner.getByRole('button', { name: 'Enchaîner une évolution depuis la Fin' }).click();
  await p.frame.getByRole('dialog').getByRole('button', { name: 'Enchaîner', exact: true }).click();
  await until(async () => (await banner.getByRole('button', { name: '‹ Précédent' }).count()) === 1);
  await p.page.waitForTimeout(500);
  return { app, banner };
}

/** On the middle step (« ‹ Précédent » from the Fin): « ◆ Début | 2 | Fin ◆ » when the row has room for the name, in a
 *  full row (`data-name`) on one row; « ◆ Début | Fin ◆ » when it has not (compact at 360 px). */
async function stepName(p, banner, label, { row, named }) {
  await banner.getByRole('button', { name: '‹ Précédent' }).click();
  const words = { true: '◆ Début | 2 | Fin ◆', false: '◆ Début | Fin ◆' };
  const seen = async () => {
    const w = await stepWords(banner);
    return named === undefined ? Object.values(words).includes(w) : w === words[named];
  };
  await until(seen);
  await p.page.waitForTimeout(300);
  const said = await stepWords(banner);
  const box = await banner.boundingBox();
  const full = await banner.getAttribute('data-full');
  const fits = await banner.getAttribute('data-name');
  const shown = said === words.true;
  check(
    (await seen()) && (!row || box.height < 52) && (!shown || (full === 'true' && fits === 'fits')),
    `draw${label}: on the middle step « ${said} »${named === undefined ? '' : named ? ', its name shown' : ', no name'}` +
      ` (${Math.round(box.width)}×${Math.round(box.height)}, ${full === 'true' ? 'full' : 'compact'})`,
  );
}

/** The text's mode: on the row (« Texte : … ▾ ») in a full banner, else the ticked entry of the section « Texte » of
 *  its « ▾ » menu (closed again by Échap). */
async function textMode(p, banner) {
  const inline = banner.getByRole('button', { name: /^Texte : / });
  if (await inline.count()) return { inline: true, mode: (await inline.innerText()).trim() };
  await banner.getByRole('button', { name: /^Amorti : / }).click();
  const menu = p.frame.getByRole('menu', { name: 'Passage' });
  await menu.waitFor();
  const ticked = menu.getByRole('group', { name: 'Texte' }).getByRole('menuitemradio', { checked: true });
  const mode = (await ticked.count()) === 1 ? `Texte : ${(await ticked.innerText()).trim()}` : '';
  await p.page.keyboard.press('Escape');
  await until(async () => (await menu.count()) === 0);
  return { inline: false, mode };
}

/** Compact: the mode chosen in the « ▾ » menu with the keyboard (Tab into it, Fin to its last entry, Entrée): one
 *  step, the menu closed, the « ▾ »'s tooltip saying it. */
async function modeByKeys(p, banner, label) {
  const ease = banner.getByRole('button', { name: /^Amorti : / });
  await ease.click();
  const menu = p.frame.getByRole('menu', { name: 'Passage' });
  await menu.waitFor();
  await p.page.keyboard.press('Tab');
  await p.page.keyboard.press('End');
  const last = await p.frame.evaluate(() => document.activeElement?.textContent?.trim());
  await p.page.keyboard.press('Enter');
  const tip = async () => (await ease.getAttribute('data-tip')) ?? '';
  check(
    last === 'Brouillage' &&
      (await until(async () => (await menu.count()) === 0 && (await tip()).endsWith('Texte : Brouillage'), 3000)),
    `draw${label}: the text’s mode chosen in « ▾ » with the keyboard (« ${last} »), the menu closed (« ${await tip()} »)`,
  );
}

/** the banner on one row (`row`), its content's width (`wide`: wider than the free area, its words in full),
 *  inside the editor, a text's mode on the row while it is full, else in its « ▾ » menu (`modeOn`: `'row'` or
 *  `'menu'` expected; undefined: as it fits; `'menu'`: chosen there with the keyboard); on the middle step, the step's name shown only in a full row on one row (`named`: shown,
 *  or not; undefined: as it fits); Échap on its menu closes the menu only, a second one deselects, the panel open. */
export async function bannerRow(p, label = '', { row = true, wide = false, named, modeOn } = {}) {
  const { app, banner } = await textBanner(p);
  const box = await banner.boundingBox();
  const editor = await app.locator('.draw-editor').boundingBox();
  const free = await boardArea(app).boundingBox();
  const { inline, mode } = await textMode(p, banner);
  check(
    (!row || box.height < 52) && boxWithin(box, editor),
    `draw${label}: the banner of a text with three steps ${row ? 'on one row, ' : ''}inside the editor ` +
      `(${Math.round(box.width)}×${Math.round(box.height)}, the free area ${Math.round(free.width)} px wide, « ${mode} »)`,
  );
  const full = (await banner.getAttribute('data-full')) === 'true';
  check(
    inline === full &&
      (modeOn === undefined || inline === (modeOn === 'row')) &&
      mode.startsWith('Texte : Automatique'),
    `draw${label}: …its text’s mode ${inline ? 'on the row' : 'in its « ▾ » menu, ticked, none on the row'}, ` +
      `the banner ${full ? 'full' : 'compact'}`,
  );
  if (modeOn === 'menu') await modeByKeys(p, banner, label);
  if (wide)
    check(
      box.width > free.width && mode.startsWith('Texte : '),
      `draw${label}: …wider than the free area (over the layers’ room), its words in full`,
    );
  await shot(p.page, `81f-draw-banner-row${label.replace(/\W+/g, '-')}`);
  await stepName(p, banner, label, { row, named });
  await banner.getByRole('button', { name: /^Amorti : / }).click();
  const menu = p.frame.getByRole('menu', { name: 'Passage' });
  await menu.waitFor();
  await p.page.keyboard.press('Escape');
  await quiet(1200); // the panel closes through a message to the page: give it time to show
  check(
    (await menu.count()) === 0 && !p.frame.isDetached() && (await banner.count()) === 1,
    `draw${label}: Échap on the banner’s « Amorti » menu closes the menu only — the layer stays chosen, the panel open`,
  );
  await p.page.keyboard.press('Escape');
  await quiet(1200);
  check(
    (await banner.count()) === 0 && !p.frame.isDetached() && (await app.locator('.draw-editor').count()) === 1,
    `draw${label}: a second Échap deselects the text — the banner gone, the panel and the editor open`,
  );
  await toHome(p);
}

/** The scope and the banner in other panels: 1200 px (the banner over the layers' room, in full) and 360 px. */
export async function bannerPanels(P) {
  const w = await P.open({ w: 1200, h: 620 });
  await openApp(w.frame);
  await bannerRow(w, ' in a 1200 px panel', { wide: true, named: true, modeOn: 'row' });
  await w.page.close();
  const q = await P.open({ w: 360, h: 620 });
  await openApp(q.frame);
  await scopeChoice(q, ' at 360 px');
  await bannerRow(q, ' at 360 px', { named: false, modeOn: 'menu' });
  await q.page.close();
}
