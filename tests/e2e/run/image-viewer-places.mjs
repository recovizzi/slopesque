// The image viewer's places (openspec: add-image-viewer, variant D): Hugo (B) opens Léa's large picture, a portrait one,
// then a small one she sends without text (120 × 80) — the ✕, the actions' row and the pills' column are placed from
// a reference box that depends on the window only (the largest 3:2 box): the ✕ above its top right corner, the actions
// under its bottom right one, the pills in a column on the area's left edge centred on its height. They are identical
// for the three pictures, and inside the area (also at 360 px); the small one opens enlarged to its minimum (its long
// side half the box's short side); the info box is always open (the text under « Léa · time », nothing to hover; without
// text one line, its padding the same on both sides); a corner's handle is a small dark dot. Captures: the three
// pictures, the handles, the info box with and without text.
import { check, shot, until } from '../lib.mjs';
import { chooseFile, png, say } from './helpers.mjs';

const box = (frame, sel) =>
  frame
    .locator(sel)
    .first()
    .evaluate(e => {
      const r = e.getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    });
/** Where the ✕, the two pills (the column), and the actions' row are. */
const placesOf = async frame => ({
  close: await box(frame, '.viewer-close .icon-btn'),
  pills: await box(frame, '.viewer-pills'),
  actions: await box(frame, '.viewer-actions'),
});
const same = (p, q) =>
  Object.keys(p).every(k => ['left', 'top', 'width', 'height'].every(d => Math.abs(p[k][d] - q[k][d]) < 0.5));
const close1 = (a, b) => Math.abs(a - b) < 1;
/** The reference box (model.ts: reference), from the dimmed area: the largest 3:2 box in the area minus its margins
 *  (56 above, 128 under, 56 at the sides), centred in it. */
function referenceOf(area) {
  const mw = area.width - 112,
    mh = area.height - 56 - 128,
    w = Math.min(mw, mh * 1.5),
    h = w / 1.5;
  return { left: area.left + 56 + (mw - w) / 2, top: area.top + 56 + (mh - h) / 2, width: w, height: h };
}
/** The controls where the reference box `ref` puts them: the ✕ 8 px above its top right corner, the actions 8 px under
 *  its bottom right one, the pills' column 8 px from the area's left edge, centred on its height. */
function atReference(p, ref, area) {
  return (
    close1(p.close.left + p.close.width, ref.left + ref.width) &&
    close1(p.close.top + p.close.height, ref.top - 8) &&
    close1(p.actions.left + p.actions.width, ref.left + ref.width) &&
    close1(p.actions.top, ref.top + ref.height + 8) &&
    close1(p.pills.left, area.left + 8) &&
    close1(p.pills.top + p.pills.height / 2, ref.top + ref.height / 2)
  );
}
/** Every control inside the area. */
const inside = (p, area) =>
  Object.values(p).every(
    r =>
      r.left >= area.left - 0.5 &&
      r.top >= area.top - 0.5 &&
      r.left + r.width <= area.left + area.width + 0.5 &&
      r.top + r.height <= area.top + area.height + 0.5,
  );
/** The ✕, the actions and the pills all inside the dimmed area of `frame`, and the controls placed from the reference box. */
export const controlsPlaced = async frame => {
  const area = await box(frame, '.viewer-area'),
    p = await placesOf(frame);
  return inside(p, area) && atReference(p, referenceOf(area), area);
};
const where = p =>
  `✕ ${p.close.left.toFixed(0)},${p.close.top.toFixed(0)}; pills ${p.pills.left.toFixed(0)},${p.pills.top.toFixed(0)}; ` +
  `actions ${p.actions.left.toFixed(0)},${p.actions.top.toFixed(0)}`;

export async function viewerPlaces({ a, b, msg, open, closed, settled }) {
  // ---- the large picture: the controls' places, its info box open with the text, its handles
  await open(b, msg);
  await settled(b.frame, '.viewer-pic');
  const area0 = await box(b.frame, '.viewer-area'),
    ref = referenceOf(area0);
  const large = await placesOf(b.frame);
  check(
    atReference(large, ref, area0) && inside(large, area0),
    `viewer: a large landscape picture — the ✕ above the reference box's top right corner, the actions under its bottom right one, the pills in a column on the left edge (${where(large)})`,
  );
  check(
    (await b.frame.locator('.viewer-pills .toolbar[aria-orientation="vertical"]').count()) === 2,
    'viewer: the zoom and rotation pills are vertical',
  );
  const text = b.frame.locator('.viewer-info-text');
  check(
    (await text.isVisible()) && (await text.textContent()) === 'la vue depuis le col',
    'viewer: the info box always open — the message’s text under « Léa · time », nothing hovered',
  );
  check((await b.frame.locator('.viewer-info button').count()) === 0, 'viewer: the info box has no chevron, no pin');
  await b.frame.locator('.viewer-pic').hover();
  const handle = b.frame.locator('.viewer-handle.se');
  await until(async () => (await handle.evaluate(h => getComputedStyle(h).opacity)) === '1');
  const dot = await handle.evaluate(h => ({
    w: h.getBoundingClientRect().width,
    bg: getComputedStyle(h).backgroundColor,
  }));
  const dark = await b.frame.evaluate(bg => {
    const m = bg.match(/[\d.]+/g)?.map(Number) ?? [255, 255, 255];
    return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 < 0.35;
  }, dot.bg);
  check(dot.w <= 11 && dark, `viewer: a corner's handle is a small dark dot (${dot.w} px, ${dot.bg})`);
  await shot(b.page, '02z-viewer-places-large-dark');
  await b.page.keyboard.press('Escape');
  await closed(b);

  // ---- a portrait picture: the same places as the landscape one
  await chooseFile(a.frame, 'phare.png', await png(a.frame, 600, 900, '#1d3557'));
  await a.frame.getByRole('button', { name: /^Image/ }).click();
  await until(async () => (await a.frame.locator('.attach-bar img').count()) === 1);
  await say(a.frame, 'le phare');
  const tall = b.frame.locator('.msg', { hasText: 'le phare' }).last();
  await until(
    async () =>
      await tall
        .locator('img.msg-image')
        .evaluate(i => i.complete && i.naturalWidth > 0)
        .catch(() => false),
    8000,
  );
  await open(b, tall);
  const portrait = await settled(b.frame, '.viewer-pic'),
    upright = await placesOf(b.frame);
  check(
    portrait.height > portrait.width && same(large, upright),
    `viewer: a portrait picture (${portrait.width.toFixed(0)} × ${portrait.height.toFixed(0)}) — the controls where the landscape one has them (${where(upright)})`,
  );
  await b.frame.locator('.lightbox-scrim').hover({ position: { x: 4, y: 200 } });
  await shot(b.page, '02z-viewer-places-portrait-dark');
  await b.page.keyboard.press('Escape');
  await closed(b);

  // ---- a small picture, without text: enlarged to its minimum, the same places
  await chooseFile(a.frame, 'petite.png', await png(a.frame, 120, 80, '#2a9d8f'));
  await a.frame.getByRole('button', { name: /^Image/ }).click();
  await until(async () => (await a.frame.locator('.attach-bar img').count()) === 1);
  await say(a.frame, '');
  const small = b.frame.locator('.msg', { has: b.frame.locator('img.msg-image') }).last();
  await until(
    async () =>
      (await small
        .locator('img.msg-image')
        .evaluate(i => i.complete && i.naturalWidth === 120)
        .catch(() => false)) && !(await small.textContent()).includes('la vue depuis le col'),
    8000,
  );
  await open(b, small);
  const pic = await settled(b.frame, '.viewer-pic'),
    area = await box(b.frame, '.lightbox.viewer');
  const least = Math.min(area.width - 112, area.height - 56 - 128) / 2;
  check(
    Math.abs(pic.width - least) < 1.5 && Math.abs(pic.height - (least * 80) / 120) < 1.5,
    `viewer: a small picture (120 × 80) opens enlarged to its minimum — ${pic.width.toFixed(1)} × ${pic.height.toFixed(1)}, its long side half the box's short side (${least.toFixed(1)})`,
  );
  const tiny = await placesOf(b.frame);
  check(same(large, tiny), `viewer: a small picture's controls where the large picture's are (${where(tiny)})`);
  const info = await box(b.frame, '.viewer-info'),
    name = await box(b.frame, '.viewer-info-head b'),
    time = await box(b.frame, '.viewer-info-head time');
  const left = name.left - info.left,
    right = info.left + info.width - (time.left + time.width);
  check(
    (await b.frame.locator('.viewer-info-text').count()) === 0 && Math.abs(left - right) < 1.5 && info.height < 40,
    `viewer: without text the info box is one line, the same padding on both sides (${left.toFixed(1)} / ${right.toFixed(1)} px)`,
  );
  await b.frame.locator('.lightbox-scrim').hover({ position: { x: 4, y: 200 } });
  await shot(b.page, '02z-viewer-places-small-dark');
  await b.page.keyboard.press('Escape');
  await closed(b);
  return small;
}
