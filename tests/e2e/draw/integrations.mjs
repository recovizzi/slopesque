// Dessin and the other apps (tasks 3.8): the viewer's pencil on Hugo's picture opens Dessin with « Répondre à Léa avec ce
// dessin » first in the export window — the reply lands as a reply; Texte riche's « Modifier dans Dessin » and « Remplacer
// l’image du document »; an SVG chosen on the home becomes vector layers.
import { check, shot, until } from '../lib.mjs';
import { png } from '../run/helpers.mjs';
import { exportWindow, openExport, press } from './outputs.mjs';
import { boardArea, centre, drag, fromFile, layerDetails, layerNames, openApp, pane, tool, toHome } from './setup.mjs';

/** The creation window of an arrival (« Ouvrir »), then the editor. */
async function arrive(p, title) {
  const dialog = p.frame.getByRole('dialog');
  await dialog.waitFor({ timeout: 15000 });
  const heading = await dialog.getByRole('heading').first().innerText();
  await dialog.getByRole('button', { name: 'Ouvrir', exact: true }).click();
  await pane(p.frame).locator('.draw-stage canvas').first().waitFor({ timeout: 15000 });
  await p.page.waitForTimeout(500);
  check(title.test(heading), `draw: the picture arrives in the creation window « ${heading} » — « Ouvrir »`);
}

/** Hugo (h) opens Léa's last picture in the viewer and draws on it with the pencil; Léa (m) reads the reply. */
export async function pencil({ m, h }) {
  await h.page.bringToFront();
  const picture = h.frame.locator('.msg .msg-open > img').last();
  await picture.click();
  const viewer = h.frame.locator('.lightbox.viewer');
  await viewer.waitFor();
  await viewer.getByRole('button', { name: 'Modifier dans Dessin', exact: true }).click();
  await arrive(h, /Image de Léa/);
  const app = pane(h.frame);
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await drag(h, [
    { x: c.x - 60, y: c.y - 40 },
    { x: c.x + 60, y: c.y + 40 },
  ]);
  await app.locator('.draw-layer, .draw-layers-fold').first().waitFor();
  await openExport(h);
  const first = exportWindow(h.frame).locator('.dw-outs > section').first();
  check(
    (await first.getAttribute('aria-label')) === 'Répondre à Léa avec ce dessin' &&
      (await first.getAttribute('class')).includes('is-forward'),
    'draw: from the viewer’s pencil, « Répondre à Léa avec ce dessin » is the first card of the export window, in colour',
  );
  await shot(h.page, '76a-draw-pencil-export');
  const replies = () => m.frame.locator('.msg.is-reply .msg-open > img').count();
  const before = await replies();
  await press(h, 'Répondre à Léa avec ce dessin', 'Envoyer');
  check(
    (await until(async () => (await replies()) === before + 1, 15000)) &&
      (await until(async () => (await exportWindow(h.frame).count()) === 0, 8000)),
    'draw: « Envoyer » — Léa reads Hugo’s drawing as a picture in reply to hers, the window closes',
  );
  await toHome(h);
}

/** An SVG of three shapes chosen on the home: vector layers, no picture. */
export async function svg(p) {
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160">
    <rect x="10" y="10" width="100" height="60" fill="#e63946"/><circle cx="170" cy="60" r="40" fill="#457b9d"/>
    <path d="M20 140 L120 100 L220 140" stroke="#1d3557" stroke-width="6" fill="none"/></svg>`;
  const app = await fromFile(p, { name: 'formes.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(markup) });
  await until(async () => (await app.locator('.draw-layer').count()) >= 1, 8000);
  const details = await layerDetails(app);
  check(
    details.length >= 1 && details.every(d => d.startsWith('Vecteur') || d.startsWith('Forme')),
    `draw: an SVG chosen on the home becomes vector layers (${(await layerNames(app)).join(', ')} — ${details.join(', ')})`,
  );
  await shot(p.page, '76c-draw-svg');
  await toHome(p);
}

/** Texte riche: an image of the document drawn on, the drawing put in its place. */
export async function richtextReplace({ m }) {
  const f = m.frame;
  await m.page.bringToFront();
  await f.locator('.app-rail').getByRole('button', { name: 'Applications', exact: true }).click();
  await f.locator('.launcher').getByRole('button', { name: 'Texte riche', exact: true }).click();
  const text = f.locator('.app-pane[data-app="text"]');
  await text.locator('.rt-app').waitFor({ timeout: 15000 });
  const [chooser] = await Promise.all([
    m.page.waitForEvent('filechooser'),
    (async () => {
      await text.locator('.rt-tools').getByRole('button', { name: 'Insérer', exact: true }).click();
      await f.getByRole('menu', { name: 'Insérer' }).locator('button', { hasText: 'Image' }).click();
    })(),
  ]);
  await chooser.setFiles({ name: 'doc.png', mimeType: 'image/png', buffer: await png(f, 640, 400, '#264653') });
  const media = text.locator('.rt-media').first();
  const server = () =>
    media
      .locator('img')
      .getAttribute('src')
      .then(s => /^(?!blob:).+/.test(s ?? '') && s);
  check(
    await until(async () => (await media.locator('.rt-media-busy').count()) === 0 && !!(await server()), 15000),
    'draw: an image in the Texte riche document, uploaded',
  );
  const before = await server();
  await media.locator('img').click();
  await media.locator('.rt-media-bar').getByRole('button', { name: 'Modifier dans Dessin' }).click();
  await arrive(m, /Image du document/);
  const app = pane(f);
  const c = await centre(boardArea(app));
  await tool(app, 'Formes').click();
  await drag(m, [
    { x: c.x - 50, y: c.y - 30 },
    { x: c.x + 50, y: c.y + 30 },
  ]);
  await app.locator('.draw-layer, .draw-layers-fold').first().waitFor();
  await openExport(m);
  const first = exportWindow(f).locator('.dw-outs > section').first();
  check(
    (await first.getAttribute('aria-label')) === 'Remplacer l’image du document',
    'draw: Texte riche’s « Modifier dans Dessin » — « Remplacer l’image du document » is the first card',
  );
  await press(m, 'Remplacer l’image du document', 'Envoyer');
  await until(async () => (await exportWindow(f).count()) === 0, 10000);
  await toHome(m);
  await f
    .locator('.app-rail')
    .getByRole('button', { name: /^Texte riche/ })
    .click();
  check(
    await until(
      async () =>
        (await media.locator('.rt-media-busy').count()) === 0 && (await server()) && (await server()) !== before,
      20000,
    ),
    'draw: « Envoyer » — the image of the document is replaced by the drawing (a new picture of the server’s)',
  );
  await shot(m.page, '76b-draw-richtext-replaced');
  await f.locator('.app-rail').getByRole('button', { name: 'Fermer Texte riche' }).click();
  await f.locator('.modal.apps-confirm').getByRole('button', { name: 'Fermer', exact: true }).click();
  await openApp(f);
}
