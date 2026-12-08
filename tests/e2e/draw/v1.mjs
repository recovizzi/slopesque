// A project of the first version (add-draw-motion, « Document v2 et anciens projets »): the real v1 project of the
// storage tests (a v1 document, an animation with stamps, an imported source and a span, and its 10 kept undo steps in
// v1) written into the device's IndexedDB as the first version stored it (its document in the store of today's
// layout), then opened in a new panel — migrated, its
// strip there, played, its kept steps undone one by one — and saved again (v2) without a complaint.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { check, ROOT, until } from '../lib.mjs';
import { openApp, pane, toHome } from './setup.mjs';

const FIXTURE = path.join(ROOT, 'apps/web/src/features/draw/app/storage/fixtures/v1-project.json');

/** A small real picture for every imported source of the fixture (its bytes in the document are only a weight). */
function picture() {
  const png = new PNG({ width: 40, height: 30 });
  for (let i = 0; i < png.data.length; i += 4) png.data.set([200, 80, 40, 255], i);
  return [...PNG.sync.write(png)];
}

/** The project written as the first version stored it (id `v1`), into the database this panel's home opened. */
async function seed(frame, project) {
  return frame.evaluate(
    async ({ project, bytes }) => {
      const name = (await indexedDB.databases()).map(d => d.name).find(n => n?.startsWith('slp-draw:'));
      if (!name) return false;
      const db = await new Promise((ok, no) => {
        const r = indexedDB.open(name);
        r.onsuccess = () => ok(r.result);
        r.onerror = () => no(r.error);
      });
      const done = new Promise((ok, no) => {
        // since the device store's third version, a project's document is in its own store (`docs`)
        const split = db.objectStoreNames.contains('docs');
        const tx = db.transaction(['projects', 'blobs', 'history', ...(split ? ['docs'] : [])], 'readwrite');
        const now = Date.now();
        if (split) tx.objectStore('docs').put({ id: 'v1', doc: project.doc });
        tx.objectStore('projects').put({
          id: 'v1',
          name: 'Ancien projet',
          createdAt: now,
          openedAt: now,
          savedAt: now,
          bytes: 60000,
          layers: project.doc.layers.length,
          animated: true,
          ...(split ? { thumbAt: 0 } : { doc: project.doc }),
          thumb: null,
          history: project.steps.map(s => s.key),
        });
        for (const s of project.steps) tx.objectStore('history').put({ ...s, project: 'v1' });
        for (const id of Object.keys(project.doc.assets))
          tx.objectStore('blobs').put({
            project: 'v1',
            id,
            blob: new Blob([new Uint8Array(bytes)], { type: 'image/png' }),
          });
        tx.oncomplete = () => ok(true);
        tx.onerror = () => no(tx.error);
      });
      const ok = await done;
      db.close();
      return ok;
    },
    { project, bytes: picture() },
  );
}

export async function v1Project(L, m) {
  const project = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
  check(project.doc.v === 1 && project.steps.length === 10, 'draw: the fixture is a v1 document with 10 kept steps');
  check(await seed(m.frame, project), 'draw: the v1 project written into the device store');
  await m.page.close();
  const p = await L.open({ w: 1000, h: 620 });
  const app = pane(p.frame);
  await openApp(p.frame);
  const card = app.locator('.dw-project');
  check(await until(async () => (await card.count()) === 1, 10000), 'draw: the home lists the v1 project');
  await card.getByRole('button').first().click();
  const strip = app.getByRole('region', { name: 'Frise des images' });
  await strip.waitFor({ timeout: 15000 });
  const frames = await strip.locator('.draw-frame').count();
  check(
    frames > 1 && (await app.locator('.draw-layer').count()) === project.doc.layers.length,
    `draw: the v1 project opens as an animation (${frames} frames, ${await app.locator('.draw-layer').count()} layers)`,
  );
  const play = strip.getByRole('button', { name: /^Lire/ });
  await play.click();
  check(await until(async () => (await strip.getByRole('button', { name: /^Pause/ }).count()) === 1), 'draw: it plays');
  await strip.getByRole('button', { name: /^Pause/ }).click();
  const undo = app.getByRole('button', { name: /^Annuler/ });
  check(await undo.isEnabled(), 'draw: « Annuler » is there (the v1 kept steps)');
  let n = 0;
  while ((await undo.isEnabled()) && n < 12) {
    await undo.click();
    n++;
    await p.page.waitForTimeout(150);
  }
  check(n === 10, `draw: the kept steps undo one by one, then no more (${n} of 10)`);
  check(await app.getByRole('button', { name: /^Rétablir/ }).isEnabled(), 'draw: « Rétablir » is there');
  await app.getByRole('button', { name: /^Rétablir/ }).click();
  await toHome(p);
  await p.page.close();
}
