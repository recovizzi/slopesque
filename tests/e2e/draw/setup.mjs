// The players of the Dessin suite — Hugo (the host, who reads the chat) and Léa (who draws) in one room — and what the
// steps share: the app opened from the launcher, a blank project made, strokes dragged, the board's pixels compared.
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import { launch } from '../apps.mjs';
import { until } from '../lib.mjs';

export const pane = frame => frame.locator('.app-pane[data-app="draw"]');
/** The strip of frames, its counter (« 2 / 5 »), the layers panel and its rows. */
export const strip = app => app.getByRole('region', { name: 'Frise des images' });
export const counter = app =>
  strip(app)
    .locator('.draw-strip-count')
    .innerText()
    .then(t => t.replace(/\s+/g, ' ').trim());
export const layers = app => app.getByRole('region', { name: 'Calques' });
export const rows = app => app.locator('.draw-layer');

/** Dessin opened from the launcher (or brought back from the rail when it is already open), its home or editor shown. */
export async function openApp(frame) {
  await launch(frame, 'Dessin');
  await pane(frame).locator('.dw-home, .dw-editor-host').first().waitFor();
}

/** The centre of an element in the page's coordinates (what the mouse takes). */
export async function centre(loc) {
  const b = await loc.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height };
}

/** A blank project (« Page vide », the format named, « Créer ») from the home; resolves once the editor shows. */
export async function blank(p, format = 'Carré') {
  const f = p.frame,
    app = pane(f);
  await app.getByRole('button', { name: /^Page vide/ }).click();
  const dialog = f.getByRole('dialog');
  await dialog
    .getByRole('group', { name: 'Format' })
    .getByRole('button', { name: new RegExp(`^${format}`) })
    .click();
  await dialog.getByRole('button', { name: 'Créer', exact: true }).click();
  await app.locator('.draw-stage canvas').first().waitFor({ timeout: 15000 });
  await p.page.waitForTimeout(400);
  return app;
}

/** The editor closed (« Fermer »): the home is back, its saving done; its projects deleted (ten at most, and each
 *  panel counts its own list: a step starts from an empty home). */
export async function toHome(p) {
  const app = pane(p.frame);
  await app.getByRole('button', { name: 'Fermer', exact: true }).click();
  await app.locator('.dw-home').waitFor();
  await emptyHome(p);
}

/** Every project of the home deleted, one by one (« Supprimer », confirmed). */
export async function emptyHome(p) {
  const app = pane(p.frame);
  const cards = app.locator('.dw-project');
  for (let n = await cards.count(); n > 0; n = await cards.count()) {
    await cards
      .first()
      .getByRole('button', { name: /^Actions : / })
      .click();
    await p.frame.getByRole('menuitem', { name: 'Supprimer' }).click();
    await p.frame
      .getByRole('alertdialog')
      .or(p.frame.getByRole('dialog'))
      .getByRole('button', { name: 'Supprimer', exact: true })
      .click();
    await until(async () => (await cards.count()) < n);
  }
}

/** A tool's button in the column, by its key (« Pinceau (B) »: its label follows its options, its key stays). */
const KEYS = { Sélection: 'V', Points: 'A', Plume: 'P', Pinceau: 'B', Gomme: 'E', Formes: 'U', Texte: 'T' };
export const tool = (app, name) => app.getByRole('button', { name: new RegExp(`\\(${KEYS[name]}\\)$`) });

/** The names of the layers, the top one first. */
export const layerNames = app =>
  app.locator('.draw-layer .draw-layer-name').evaluateAll(es => es.map(e => e.firstChild.textContent));
/** The detail line (« 2 traits ») of the layers, the top one first. */
export const layerDetails = app => app.locator('.draw-layer .draw-layer-name small').allTextContents();

/** A drag through `points` (page coordinates), `keys` held (« Shift »). */
export async function drag(p, points, { keys = [], steps = 6 } = {}) {
  for (const k of keys) await p.page.keyboard.down(k);
  await p.page.mouse.move(points[0].x, points[0].y);
  await p.page.mouse.down();
  for (const q of points.slice(1)) await p.page.mouse.move(q.x, q.y, { steps });
  await p.page.mouse.up();
  for (const k of keys) await p.page.keyboard.up(k);
}

/** A region of the page as pixels (the board where nothing of the overlay is). */
export async function grab(p, clip) {
  return PNG.sync.read(await p.page.screenshot({ clip }));
}
/** How many pixels differ between two grabs (a small colour tolerance). */
export function differ(a, b) {
  if (a.width !== b.width || a.height !== b.height) return Infinity;
  return pixelmatch(a.data, b.data, null, a.width, a.height, { threshold: 0.1 });
}
/** Where the board is shown (the stage is wider: the overlay is over it). */
export const boardArea = app => app.locator('.draw-free');

/** A square of the board around its centre, `half` px each side (clear of the overlay). */
export async function aroundCentre(app, half = 130) {
  const c = await centre(boardArea(app));
  return { x: Math.round(c.x - half), y: Math.round(c.y - half), width: 2 * half, height: 2 * half };
}

/** « Page vide » with the « Animation » switch on: one frame, the strip shown. */
export async function animatedProject(p) {
  const f = p.frame,
    app = pane(f);
  await app.getByRole('button', { name: /^Page vide/ }).click();
  await f.getByRole('dialog').getByRole('switch', { name: 'Animation' }).click();
  await f.getByRole('dialog').getByRole('button', { name: 'Créer', exact: true }).click();
  await strip(app).waitFor({ timeout: 15000 });
  await p.page.waitForTimeout(500);
  return app;
}

/** A drag from (x0, y0) to (x1, y1) around `c` (with « Formes »: a square). */
export const dragBox = (p, c, x0, y0, x1, y1) =>
  drag(p, [
    { x: c.x + x0, y: c.y + y0 },
    { x: c.x + x1, y: c.y + y1 },
  ]);

/** The box `inner` inside `outer` (a pixel of rounding allowed). */
export const boxWithin = (inner, outer) =>
  inner.x >= outer.x - 1 &&
  inner.y >= outer.y - 1 &&
  inner.x + inner.width <= outer.x + outer.width + 1 &&
  inner.y + inner.height <= outer.y + outer.height + 1;

/** A project from a file chosen on the home (« Partir d’une image »), the creation window taken as it comes. */
export async function fromFile(p, file) {
  const f = p.frame,
    app = pane(f);
  const chooser = p.page.waitForEvent('filechooser');
  await app.getByRole('button', { name: /^Partir d’une image/ }).click();
  await (await chooser).setFiles(file);
  await f.getByRole('dialog').getByRole('button', { name: 'Créer', exact: true }).click();
  await app.locator('.draw-stage canvas').first().waitFor({ timeout: 15000 });
  await p.page.waitForTimeout(500);
  return app;
}
