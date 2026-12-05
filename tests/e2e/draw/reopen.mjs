// The project kept on the device: the panel closed and opened again (a new page, the same browser: the extension's
// IndexedDB), the card still on the home, the project reopened with its layer and its kept undo steps (« Annuler »
// takes the rectangle away, « Rétablir » brings it back); downloaded as a PNG from the export
// round's window, its « Télécharger » card (the download event, a PNG of the project's 1024 × 1024), and as a WebP.
import fs from 'node:fs';
import { check, shot, until } from '../lib.mjs';
import { openApp, pane } from './setup.mjs';

const PNG_SIGNATURE = '89504e470d0a1a0a';

export async function reopen({ L, l }) {
  await l.page.close();
  const p = await L.open();
  const f = p.frame,
    app = pane(f);
  // the open apps are kept on the device: Dessin, left shown, is found again (not the chat)
  await f.locator('.app-open .app-bubble[data-flip="draw"]').waitFor({ timeout: 15000 });
  await openApp(f);
  const card = app.locator('.dw-project');
  check(
    (await until(async () => (await card.count()) === 1, 10000)) &&
      (await app.getByText('1/10').count()) === 1 &&
      (await card.innerText()).includes('1 calque'),
    'draw: the panel opened again — the project is still on the home (1/10, 1 calque)',
  );
  await shot(p.page, '71a-draw-reload-home');
  await card.getByRole('button').first().click();
  const rows = app.locator('.draw-layer');
  check(
    (await until(async () => (await rows.count()) === 1, 10000)) &&
      (await app.locator('.dw-title').innerText()).includes('Enregistré'),
    'draw: the project opens again with its layer, « Enregistré »',
  );
  const undo = app.getByRole('button', { name: /^Annuler/ }),
    redo = app.getByRole('button', { name: /^Rétablir/ });
  check(await undo.isEnabled(), 'draw: reopened, « Annuler » is there (the undo steps kept with the project)');
  await undo.click();
  check(await until(async () => (await rows.count()) === 0), 'draw: the kept step undone — the rectangle gone');
  await redo.click();
  check(await until(async () => (await rows.count()) === 1), 'draw: « Rétablir » brings it back');
  await shot(p.page, '71b-draw-reopened');

  // ---- downloaded as a PNG, then a WebP, from the export window's « Télécharger » card
  const download = async format => {
    await app.getByRole('button', { name: 'Exporter' }).click();
    const win = f.getByRole('dialog', { name: 'Exporter et envoyer' });
    const out = win.getByRole('region', { name: 'Télécharger' });
    await out.getByRole('group', { name: 'Format' }).getByRole('button', { name: format, exact: true }).click();
    const button = out.getByRole('button', { name: 'Télécharger', exact: true });
    await until(() => button.isEnabled(), 15000); // the chosen format rendered, its weight measured
    const done = p.page.waitForEvent('download', { timeout: 15000 });
    await button.click();
    const d = await done;
    const file = await d.path();
    await win.getByRole('button', { name: 'Fermer', exact: true }).click();
    await win.waitFor({ state: 'detached' });
    return { name: d.suggestedFilename(), bytes: fs.readFileSync(file) };
  };
  const png = await download('PNG');
  check(
    png.name === 'Sans titre.png' &&
      png.bytes.subarray(0, 8).toString('hex') === PNG_SIGNATURE &&
      png.bytes.readUInt32BE(16) === 1024 &&
      png.bytes.readUInt32BE(20) === 1024,
    `draw: « Télécharger », PNG — Sans titre.png, a PNG of 1024 × 1024 (got ${png.name}, ${png.bytes.readUInt32BE(16)} × ${png.bytes.readUInt32BE(20)})`,
  );
  const webp = await download('WebP');
  check(
    webp.name === 'Sans titre.webp' &&
      webp.bytes.subarray(0, 4).toString() === 'RIFF' &&
      webp.bytes.subarray(8, 12).toString() === 'WEBP',
    'draw: « Télécharger », WebP — Sans titre.webp, a WebP file',
  );
  await app.getByRole('button', { name: 'Fermer', exact: true }).click();
  await card.waitFor();
  return p;
}
