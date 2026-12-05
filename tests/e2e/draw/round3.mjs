// The retours of 2026-12-05 (2), round 3 (openspec add-draw-app 7.x, décisions 37 to 41): the strip's play icon centred in
// its button, the « Plus d'outils » menu whole and on top of the strip (wide, 360 px, a low panel), the export
// window scrolling its outputs alone (the preview fixed), an SVG of more than 10 layers mixed into one (pasted into a project, and
// chosen on the home).
import { check, shot, until } from '../lib.mjs';
import { exportWindow, openExport } from './outputs.mjs';
import { blank, layerNames, openApp, pane, toHome } from './setup.mjs';

const strip = app => app.getByRole('region', { name: 'Frise des images' });

/** A new animation project (the « Animation » switch on), its strip shown. */
async function animation(p) {
  const f = p.frame,
    app = pane(f);
  await app.getByRole('button', { name: /^Page vide/ }).click();
  await f.getByRole('dialog').getByRole('switch', { name: 'Animation' }).click();
  await f.getByRole('dialog').getByRole('button', { name: 'Créer', exact: true }).click();
  await strip(app).waitFor({ timeout: 15000 });
  await p.page.waitForTimeout(500);
  return app;
}

/** The icon of a button centred in it, to a pixel. */
async function centred(button, icon = 'svg') {
  const b = await button.boundingBox(),
    i = await button.locator(icon).first().boundingBox();
  return Math.max(
    Math.abs(b.x + b.width / 2 - (i.x + i.width / 2)),
    Math.abs(b.y + b.height / 2 - (i.y + i.height / 2)),
  );
}

/** « Plus d'outils » opened: its box inside the editor, and the element at its middle (and bottom) a part of it. */
async function moreToolsMenu(p, app, name) {
  const f = p.frame;
  await app.getByRole('button', { name: 'Plus d’outils' }).click();
  const menu = f.getByRole('menu', { name: 'Plus d’outils' });
  await menu.waitFor();
  await p.page.waitForTimeout(250);
  const m = await menu.boundingBox(),
    e = await app.locator('.draw-editor').boundingBox();
  const inside = m.x >= e.x && m.y >= e.y && m.x + m.width <= e.x + e.width && m.y + m.height <= e.y + e.height;
  const onTop = await menu.evaluate(el => {
    const r = el.getBoundingClientRect();
    return [0.1, 0.5, 0.9].every(k => {
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * k);
      return hit && el.contains(hit);
    });
  });
  check(
    inside && onTop,
    `draw: ${name} — « Plus d’outils » whole inside the editor and above the strip, the colours and the options`,
  );
  await shot(p.page, `77-draw-more-${name.split(' ')[0]}`);
  await menu.getByRole('menuitemradio', { name: /^Pipette/ }).click(); // reachable: it can be chosen
  check(
    await until(
      async () =>
        (await app
          .getByRole('toolbar', { name: 'Outils' })
          .getByRole('button', { name: /^Pipette/ })
          .count()) === 1,
    ),
    `draw: ${name} — an entry of the menu (Pipette) can be chosen: its tool joins the column`,
  );
}

const MANY = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#fde68a"/>${Array.from(
  { length: 12 },
  (_, i) => `<text x="20" y="${24 + 22 * i}" font-size="16" fill="#1d3557">Ligne ${i + 1}</text>`,
).join('')}</svg>`;

export async function playAndMenus(m, P) {
  const app = await animation(m);
  const play = strip(app).getByRole('button', { name: /^Lire/ });
  const off = await centred(play);
  check(off <= 1, `draw: the strip's play icon is centred in its button (off by ${off.toFixed(1)} px)`);
  for (const b of await app.locator('.icon-btn.round').all()) {
    if (!(await b.isVisible())) continue;
    const o = await centred(b);
    check(
      o <= 1,
      `draw: round button « ${await b.getAttribute('aria-label')} » has its icon centred (off by ${o.toFixed(1)} px)`,
    );
  }
  await moreToolsMenu(m, app, 'wide, with the strip');
  await toHome(m);
  for (const [w, h, name] of [
    [360, 620, '360 px, with the strip'],
    [780, 420, 'a low panel, with the strip'],
  ]) {
    const q = await P.open({ w, h });
    await openApp(q.frame);
    const a = await animation(q);
    await moreToolsMenu(q, a, name);
    await toHome(q);
    await q.page.close();
  }
}

/** The export window of an animation: only the column of outputs scrolls, the preview stays where it is. */
async function exportColumns(p, name) {
  const app = await animation(p);
  await strip(app).getByRole('button', { name: 'Actions sur la sélection' }).click();
  await p.frame.getByRole('menuitem', { name: /^Dupliquer/ }).click();
  await p.page.waitForTimeout(400);
  await openExport(p);
  const win = exportWindow(p.frame);
  const view = win.locator('.dw-outs-view');
  const previewTop = async () => (await win.locator('.dw-export-preview').boundingBox()).y;
  check(
    await view.evaluate(el => el.scrollHeight > el.clientHeight),
    `draw: ${name} — the outputs are taller than their column (it scrolls)`,
  );
  const before = await previewTop();
  const v = await view.boundingBox();
  await p.page.mouse.move(v.x + v.width / 2, v.y + v.height / 2);
  await p.page.mouse.wheel(0, 150);
  await p.page.waitForTimeout(400);
  const moved = await view.evaluate(el => el.scrollTop);
  const body = await win.locator('.modal-body').evaluate(el => el.scrollTop);
  check(
    moved > 20 && body === 0 && Math.abs((await previewTop()) - before) < 1,
    `draw: ${name} — the wheel over the outputs scrolls them only (${moved} px), the preview and the window stay`,
  );
  await view.evaluate(el => (el.scrollTop = el.scrollHeight));
  await p.page.waitForTimeout(300);
  const action = win.getByRole('button', { name: 'Télécharger', exact: true }).last();
  const [a, w] = [await action.boundingBox(), await win.boundingBox()];
  check(
    a.y >= w.y && a.y + a.height <= w.y + w.height,
    `draw: ${name} — scrolled to the end, « Télécharger » is inside the window`,
  );
  await shot(p.page, `77b-draw-export-${name.split(' ')[0]}`);
  await win.getByRole('button', { name: 'Fermer', exact: true }).click();
  await toHome(p);
}

export async function exportScroll(m, P) {
  await exportColumns(m, 'wide');
  const q = await P.open({ w: 360, h: 620 });
  await openApp(q.frame);
  await exportColumns(q, '360 px');
  await q.page.close();
}

/** An SVG of a rectangle and twelve texts (13 layers) pasted into a project, then chosen on the home. */
export async function bigSvg(m) {
  const f = m.frame;
  let app = await blank(m);
  await f.evaluate(svg => {
    const data = new DataTransfer();
    data.items.add(new File([svg], 'lignes.svg', { type: 'image/svg+xml' }));
    document
      .querySelector('.draw-editor')
      .dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, MANY);
  check(
    await until(async () => (await layerNames(app)).length === 1, 10000),
    `draw: an SVG of 13 layers pasted into a project becomes ONE layer (${(await layerNames(app)).join(', ')})`,
  );
  check(
    await until(async () => (await f.getByText(/^Ce SVG dépassait les 10 calques/).count()) > 0, 5000),
    'draw: and its note says it was mixed',
  );
  await shot(m.page, '77c-draw-svg-mixed');
  await m.page.keyboard.press('Control+z');
  check(await until(async () => (await layerNames(app)).length === 0), 'draw: one Annuler takes the whole SVG away');
  await toHome(m);
  const chooser = m.page.waitForEvent('filechooser');
  await pane(f)
    .getByRole('button', { name: /^Partir d’une image/ })
    .click();
  await (await chooser).setFiles({ name: 'lignes.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(MANY) });
  check(
    await until(async () => (await f.getByText(/dépasse les 10 calques : il sera mixé en un seul/).count()) > 0, 8000),
    'draw: « Partir d’une image » says (a Toast) that an SVG of 13 layers will be mixed into one',
  );
  await f.getByRole('dialog').getByRole('button', { name: 'Créer', exact: true }).click();
  app = pane(f);
  await app.locator('.draw-stage canvas').first().waitFor({ timeout: 15000 });
  check(
    await until(async () => (await layerNames(app)).length === 1, 10000),
    `draw: the same SVG chosen on the home makes a project of ONE layer (${(await layerNames(app)).join(', ')})`,
  );
  await toHome(m);
}
