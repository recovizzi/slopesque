// « Voir le livre » and, first, the welcome animation (welcome.mjs) (F-101 to F-103, F-123, T-110, T-111, TS-LEC-17
// to 25). The preview of a drawn book (« Livre d'exemple », the development build's) from its studio by Ctrl+Entrée, the engine in
// its test mode: its real pages rendered, the scenes of the engine — the closed cover, spread 2, a page lifted halfway
// from its top corner, the zoom ×2, the spine, the three backgrounds — each drawn twice the same, pixel for pixel; back
// to the front garde, the garde no longer changing once the page has landed (`garde-return.mjs`);
// Escape closes the preview, not the panel: the studio again. Tab on the page opens it, « Éditer cette page » comes
// back on the page aimed at; a version « Ouvrir en lecture », read only. Then the preview's screens in light and dark,
// at 360, 780 and 1280 px, and in a low panel.
import fs from 'node:fs';
import path from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { check, shot, until } from '../lib.mjs';
import { gardeReturn } from './garde-return.mjs';
import { openBook, pane, panel, titles } from './setup.mjs';
import { welcomeOnce } from './welcome.mjs';

export const SAMPLE = 'Pipo le petit nuage';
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

/** The sample book open in the studio (added to the home first when it is not there). */
export async function openSample(f) {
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

/** The mouse over the book: the controls shown (they sleep after 3 s). */
async function awake(f, page) {
  const box = await f.locator('.mph-preview:not([hidden]) .mph-preview-canvas').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const head = f.locator('.mph-preview:not([hidden]) .mph-preview-head');
  await until(() => head.evaluate(e => getComputedStyle(e).opacity === '1'), 2000);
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
  // the studio's thumbnails first, then each page's picture made, low then full near the spread shown (the engine's
  // levels of detail keep the far ones low)
  const full = async () => {
    const t = (await state(f)).textures;
    const levels = Object.values(t);
    return t.spine === 'full' && levels.filter(l => l === 'full').length >= 4 && levels.length >= 6;
  };
  // idle too: the studio's thumbnails caught up meanwhile (a book never written: the sample) share its renders
  const rendered = await until(async () => (await full()) && (await state(f)).idle, 30000);
  const s = await state(f);
  check(
    rendered,
    `book: « Voir le livre » — the drawn book’s pages rendered and on the GPU (${JSON.stringify(s.textures)})`,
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

  await gardeReturn(f, 'book: the preview', '.mph-preview-canvas');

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
  // a spread away from the page open (spread n shows pages 2n − 2 and 2n − 1), the mouse on no page: its right one
  const open = Number(/Page (\d+)/.exec(before)?.[1] ?? 1);
  const [spread, right] = Math.floor(open / 2) + 1 === 3 ? [1, 1] : [3, 5];
  await goTo(f, spread);
  await idle(f);
  await page.mouse.move(10, 10);
  await dialog(f).getByRole('button', { name: 'Éditer cette page' }).click();
  const back = await until(
    async () => (await dialog(f).count()) === 0 && new RegExp(`Page ${right}\\b`).test(await nav(f)),
    5000,
  );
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
  await until(async () => Object.values((await state(f)).textures).includes('full'), 15000);
  await idle(f);
  check(
    read && (await dialog(f).getByRole('button', { name: 'Éditer cette page' }).count()) === 0,
    'book: « Ouvrir en lecture » — the version in the preview, nothing to edit (F-123)',
  );
  await awake(f, page);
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
      await awake(f, p.page);
      await shot(p.page, `93-book-preview-${w}${low ? `x${h}` : ''}-${colors}`);
      await p.page.close();
    }
}
