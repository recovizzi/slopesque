// Dessin, exports of a project: the export window of an animation scrolling its outputs alone (the preview fixed), an
// SVG of more than 10 layers mixed into one (pasted into a project, and chosen on the home).
import { check, shot, until } from '../lib.mjs';
import { exportWindow, openExport } from './outputs.mjs';
import { animatedProject, blank, layerNames, openApp, pane, strip, toHome } from './setup.mjs';

const MANY = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#fde68a"/>${Array.from(
  { length: 12 },
  (_, i) => `<text x="20" y="${24 + 22 * i}" font-size="16" fill="#1d3557">Ligne ${i + 1}</text>`,
).join('')}</svg>`;

/** The export window of an animation: only the column of outputs scrolls, the preview stays where it is. */
async function exportColumns(p, name) {
  const app = await animatedProject(p);
  await strip(app).getByRole('button', { name: 'Actions sur les images' }).click();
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
