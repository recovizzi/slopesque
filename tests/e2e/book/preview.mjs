// « Voir le livre » and the welcome animation (F-001 to F-004, F-101 to F-103, T-110, T-111, TS-ACC-01/03/04,
// TS-LEC-17 to 25). The welcome: over the home already there, gone within 2.5 s; not again when the app is opened
// again in the same panel; again in a new panel, ended by a click; never once « Animation d'accueil » is off. The
// preview of a drawn book (« Livre d'exemple », the development build's) from its studio by Ctrl+Entrée, the engine in
// its test mode: its real pages rendered, the scenes of the engine — the closed cover, spread 2, a page lifted halfway
// from its top corner, the zoom ×2, the spine, the three backgrounds — each drawn twice the same, pixel for pixel;
// Escape closes the preview, not the panel: the studio again. Tab on the page opens it, « Éditer cette page » comes
// back on the page aimed at; a version « Ouvrir en lecture », read only. Then the preview's screens in light and dark,
// at 360, 780 and 1280 px, and in a low panel.
import fs from 'node:fs';
import path from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { check, holds, shot, until } from '../lib.mjs';
import { openBook, pane, panel, titles, welcome } from './setup.mjs';

const SAMPLE = 'Pipo le petit nuage';
const OUT = process.env.E2E_BOOK_SCENES ?? path.join(import.meta.dirname, '../shots/book-scenes');
const BACKGROUNDS = {
  solid: { kind: 'solid', color: '#efe6d6', intensity: 'normal' },
  starry: { kind: 'starry', density: 0.5, intensity: 'normal' },
  snow: { kind: 'snow', density: 0.5, intensity: 'normal' },
};

/** The engine's test API in the panel (T-110). */
const goTo = (f, position) => f.evaluate(n => window.__MPH_TEST__.goToSpread(n), position);
const drag = (f, from, to) => f.evaluate(([a, b]) => window.__MPH_TEST__.simulateDrag(a, b, 12, false), [from, to]);
const idle = f => f.evaluate(() => window.__MPH_TEST__.whenIdle());
const state = f => f.evaluate(() => window.__MPH_TEST__.getState());
const dialog = f => f.getByRole('dialog', { name: `Aperçu de « ${SAMPLE} »` });
const nav = f => pane(f).locator('.mph-page-nav-label').innerText();

async function welcomeOnce(L) {
  const p = await panel(L, { w: 780, h: 620 });
  const f = p.frame;
  const t0 = Date.now();
  await openBook(f, { welcome: 'keep' });
  const over = (await welcome(f).count()) === 1 && (await pane(f).locator('.mph-home').count()) === 1;
  check(over, 'book: the welcome animation plays over the home, already mounted under it (TS-ACC-01)');
  await until(async () => (await f.locator('.mph-welcome canvas').count()) === 1, 2000);
  await shot(p.page, '93-book-welcome-780-light');
  const gone = await until(async () => (await welcome(f).count()) === 0, 6000);
  check(
    gone,
    `book: the welcome animation fades into the home (${((Date.now() - t0) / 1000).toFixed(1)} s, the launch included)`,
  );
  await f
    .locator('.app-rail')
    .getByRole('button', { name: /^Salon/ })
    .click();
  await f.locator('.app-rail').getByRole('button', { name: 'Fermer Ma Petite Histoire' }).click({ force: true });
  await openBook(f, { welcome: 'keep' });
  check(
    await holds(async () => (await welcome(f).count()) === 0, 1500),
    'book: opened again in the same panel, no animation (TS-ACC-04)',
  );
  await p.page.close();

  const q = await panel(L, { w: 780, h: 620, colors: 'dark' });
  await openBook(q.frame, { welcome: 'keep' });
  check((await welcome(q.frame).count()) === 1, 'book: a new panel — the animation again (TS-ACC-04)');
  await welcome(q.frame).click();
  check(
    await until(async () => (await welcome(q.frame).count()) === 0, 1500),
    'book: a click ends it at once (TS-ACC-03)',
  );
  await pane(q.frame).getByRole('button', { name: 'Paramètres' }).click();
  const win = q.frame.getByRole('dialog', { name: 'Paramètres' });
  await win.getByRole('switch', { name: 'Animation d’accueil' }).click();
  await win.getByRole('button', { name: 'Fermer', exact: true }).click();
  await q.page.close();

  const r = await panel(L, { w: 780, h: 620 });
  await openBook(r.frame, { welcome: 'keep' });
  check(
    await holds(async () => (await welcome(r.frame).count()) === 0, 1500),
    'book: « Animation d’accueil » off — never (TS-ACC-04)',
  );
  await r.frame.evaluate(() => {
    for (const k of Object.keys(localStorage)) if (k.startsWith('slp-book-settings:')) localStorage.removeItem(k);
  });
  await r.page.close();
}

/** The sample book open in the studio (added to the home first when it is not there). */
async function openSample(f) {
  await f.evaluate(() => localStorage.setItem('slp-book-test', '1'));
  const app = pane(f);
  if (await app.locator('.mph-studio').count()) {
    await app.getByRole('button', { name: 'Retour' }).click();
    await app.locator('.mph-home').waitFor({ timeout: 10000 });
  }
  if (!(await titles(f)).includes(SAMPLE)) {
    const first = app.getByRole('button', { name: 'Livre d’exemple' });
    if (await first.count()) await first.click();
    else {
      await app.getByRole('button', { name: /^Nouveau livre/ }).click();
      await f.getByRole('menuitem', { name: 'Livre d’exemple' }).click();
    }
    await until(async () => (await titles(f)).includes(SAMPLE), 10000);
  }
  await app.locator('.mph-book-open', { hasText: SAMPLE }).click();
  await app.locator('.mph-studio .draw-editor').waitFor({ timeout: 20000 });
}

/** « Voir le livre » by Ctrl+Entrée in the studio, its pictures all on the GPU. */
async function openPreview(f, page) {
  await page.keyboard.press('Control+Enter');
  await dialog(f).waitFor({ timeout: 15000 });
  await until(() => f.evaluate(() => Boolean(window.__MPH_TEST__)), 15000);
  await idle(f);
}

/** Escape: the preview hidden, the studio under it. */
async function closed(f, page) {
  await page.keyboard.press('Escape');
  return until(async () => (await dialog(f).count()) === 0 && (await pane(f).locator('.mph-studio').count()) === 1);
}

/** The canvas captured twice, the engine left still between: the same pixels (T-111). */
async function scene(f, name) {
  await idle(f);
  const canvas = f.locator('.mph-preview-canvas');
  const a = PNG.sync.read(await canvas.screenshot());
  await f.evaluate(() => window.__MPH_TEST__.advance(0));
  const b = PNG.sync.read(await canvas.screenshot());
  const diff = pixelmatch(a.data, b.data, null, a.width, a.height, { threshold: 0 });
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `${name}.png`), PNG.sync.write(a));
  check(diff === 0, `book: scene « ${name} » drawn twice the same (${diff} pixels differ)`);
}

export async function preview(L) {
  await welcomeOnce(L);

  const p = await panel(L, { w: 780, h: 620 });
  const f = p.frame;
  await openBook(f);
  await openSample(f);
  await openPreview(f, p.page);
  const s = await state(f);
  const textures = Object.values(s.textures);
  check(
    s.idle && textures.length > 0 && textures.every(l => l === 'full'),
    `book: « Voir le livre » — the drawn book’s pages rendered and on the GPU (${textures.length} textures)`,
  );
  console.log(`book: G1 — the preview shows a stored book’s real pages in the panel (${new Date().toISOString()})`);
  // the controls out of the scenes (they fade after 3 s: not a picture of the book)
  await f.addStyleTag({ content: '.mph-preview-head, .mph-preview-foot { visibility: hidden; }' });

  await goTo(f, 0);
  await scene(f, 'cover-closed');
  check((await state(f)).closed === 'front', 'book: the closed cover');
  await goTo(f, 2);
  await scene(f, 'spread-2');
  check((await state(f)).label.includes('2'), 'book: spread 2');
  await drag(f, { side: 'right', u: 0.97, v: 0.96 }, { side: 'right', u: 0.02, v: 0.8 });
  await scene(f, 'corner-50');
  await goTo(f, 2);
  await f.evaluate(() => window.__MPH_TEST__.setZoom(2));
  await scene(f, 'zoom-2');
  check(Math.abs((await state(f)).zoom - 2) < 0.01, 'book: the zoom ×2');
  await goTo(f, 0);
  const box = await f.locator('.mph-preview-canvas').boundingBox();
  await drag(f, { x: box.width / 2, y: box.height / 2 }, { x: box.width * 0.85, y: box.height / 2 });
  await scene(f, 'spine');
  check(Math.abs((await state(f)).rotation.yaw) > 0.4, 'book: the closed book turned — its spine');
  for (const [kind, bg] of Object.entries(BACKGROUNDS)) {
    await goTo(f, 2);
    await f.evaluate(b => window.__MPH_TEST__.setBackground(b), bg);
    await scene(f, `background-${kind}`);
    check((await state(f)).background === kind, `book: the background « ${kind} »`);
  }

  check(await closed(f, p.page), 'book: Escape closes the preview, the panel stays: the studio again (F-103)');
  await f.addStyleTag({ content: '.mph-preview-head, .mph-preview-foot { visibility: visible; }' });
  await editAndTab(f, p.page);
  await readVersion(f, p.page);
  await p.page.close();
  await screens(L);
}

/** Tab on the page opens the preview; « Éditer cette page » on spread 2 comes back to its page (F-101, F-102). */
async function editAndTab(f, page) {
  const app = pane(f);
  const before = await nav(f);
  await app.locator('.mph-editor-pane .draw-editor').focus();
  await page.keyboard.press('Tab');
  check(await until(async () => (await dialog(f).count()) === 1, 5000), 'book: Tab on the page — « Voir le livre »');
  await idle(f);
  await goTo(f, 2);
  await idle(f);
  await page.mouse.move(10, 10);
  await dialog(f).getByRole('button', { name: 'Éditer cette page' }).click();
  const back = await until(async () => (await dialog(f).count()) === 0 && (await nav(f)) !== before, 5000);
  check(back, `book: « Éditer cette page » — the studio on the page aimed at (${before} → ${await nav(f)})`);
}

/** A version saved, then « Ouvrir en lecture »: the preview with nothing to edit; Escape, the versions again (F-123). */
async function readVersion(f, page) {
  const app = pane(f);
  await app
    .locator('.mph-editor-pane')
    .click({ position: { x: 5, y: 5 } })
    .catch(() => {});
  await page.keyboard.press('Control+s');
  const save = f.getByRole('dialog', { name: 'Enregistrer une version' });
  await save.waitFor({ timeout: 8000 });
  await save.getByRole('textbox').fill('Le nuage lu');
  await save.getByRole('button', { name: 'Enregistrer' }).click();
  await save.waitFor({ state: 'detached', timeout: 10000 });
  await app.getByRole('button', { name: /^Versions/ }).click();
  await f.getByRole('menuitem', { name: 'Toutes les versions…' }).click();
  const versions = f.getByRole('dialog', { name: /^Versions de/ });
  await versions.getByRole('button', { name: 'Ouvrir en lecture : Le nuage lu' }).click();
  const read = await until(async () => (await dialog(f).count()) === 1, 15000);
  check(
    read && (await dialog(f).getByRole('button', { name: 'Éditer cette page' }).count()) === 0,
    'book: « Ouvrir en lecture » — the version in the preview, nothing to edit (F-123)',
  );
  await shot(page, '93-book-preview-version');
  await page.keyboard.press('Escape');
  check(
    await until(async () => (await dialog(f).count()) === 0 && (await versions.count()) === 1, 5000),
    'book: the version closed — the versions’ window again',
  );
  await versions.getByRole('button', { name: 'Fermer' }).first().click();
}

const SIZES = [
  { w: 360, h: 620 },
  { w: 780, h: 620 },
  { w: 1280, h: 620 },
  { w: 780, h: 420, low: true },
];

async function screens(L) {
  for (const colors of ['light', 'dark'])
    for (const { w, h, low } of SIZES) {
      const p = await panel(L, { w, h, colors });
      const f = p.frame;
      await openBook(f);
      await openSample(f);
      await openPreview(f, p.page);
      const edit = f.getByRole('button', { name: 'Éditer cette page' });
      check(
        (await edit.innerText()).trim() === (low ? '' : 'Éditer cette page'),
        `book: « Éditer cette page »${low ? ' as an icon in a low panel' : ' in words'} (${w}×${h})`,
      );
      await p.page.mouse.move(w / 2, h / 2);
      await shot(p.page, `93-book-preview-${w}${low ? `x${h}` : ''}-${colors}`);
      await p.page.close();
    }
}
