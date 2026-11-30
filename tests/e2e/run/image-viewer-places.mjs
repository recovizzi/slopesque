// The image viewer's places (openspec: add-image-viewer, retours du 2026-11-30): Hugo (B) opens Léa's large picture,
// a portrait one, then a small one she sends without text (120 × 80) — the ✕ and the controls sit at the corners of
// the picture's largest size (the ✕ above its top right corner, the pills under its bottom left one, the round buttons
// under its bottom right one); the portrait, narrower than the controls, has them in a row of their least width
// centred under it; the small one has them where its largest size puts them (the large one's: the same proportions),
// and opens enlarged to its minimum (its long side half the box's short side); the info box is always open (the text
// under « Léa · time », nothing to hover; without text one line, its padding the same on both sides); a corner's
// handle is a small dark dot. Captures: the three pictures, the handles, the info box with and without text.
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
/** Where the ✕, the two pills and the round buttons are. */
const placesOf = async frame => ({
  close: await box(frame, '.viewer-close .icon-btn'),
  zoom: await box(frame, '.viewer-controls .toolbar'),
  open: await box(frame, '.viewer-controls > :last-child'),
});
const same = (p, q) =>
  Object.keys(p).every(k => ['left', 'top', 'width', 'height'].every(d => Math.abs(p[k][d] - q[k][d]) < 0.5));
/** The controls' least width (model.ts: CONTROLS_MIN): two pills, three round buttons, the gaps. */
const CONTROLS_MIN = 338;
const close1 = (a, b) => Math.abs(a - b) < 1;
/** The ✕ and the controls at the corners of `box` (the picture's largest size): the ✕ 8 px above its top right
 *  corner, the row 8 px under it (the pills on its top, the round buttons centred on the pills' height) — as wide as
 *  the box, or CONTROLS_MIN wide centred on it when the box is narrower. */
function atCorners(p, box) {
  const w = Math.max(box.width, CONTROLS_MIN),
    left = box.left + (box.width - w) / 2,
    bottom = box.top + box.height;
  return (
    close1(p.close.left + p.close.width, box.left + box.width) &&
    close1(p.close.top + p.close.height, box.top - 8) &&
    close1(p.zoom.left, left) &&
    close1(p.zoom.top, bottom + 8) &&
    close1(p.open.left + p.open.width, left + w) &&
    close1(p.open.top + p.open.height / 2, p.zoom.top + p.zoom.height / 2)
  );
}
const where = p =>
  `✕ ${p.close.left.toFixed(0)},${p.close.top.toFixed(0)}; pills ${p.zoom.left.toFixed(0)},${p.zoom.top.toFixed(0)}; ` +
  `open ${(p.open.left + p.open.width).toFixed(0)}`;

export async function viewerPlaces({ a, b, msg, open, closed, settled }) {
  // ---- the large picture: the controls' places, its info box open with the text, its handles
  await open(b, msg);
  const big = await settled(b.frame, '.viewer-pic');
  const large = await placesOf(b.frame);
  check(
    atCorners(large, big),
    `viewer: a large landscape picture — the ✕ above its top right corner, the pills under its bottom left one, the round buttons under its bottom right one (${where(large)})`,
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

  // ---- a portrait picture, narrower than the controls: the ✕ at its top right corner, the row centred under it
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
    portrait.width < CONTROLS_MIN && atCorners(upright, portrait),
    `viewer: a portrait picture (${portrait.width.toFixed(0)} px wide) — the ✕ above its top right corner, the controls in a row of their least width (${CONTROLS_MIN} px) centred under it (${where(upright)})`,
  );
  await b.frame.locator('.lightbox-scrim').hover({ position: { x: 4, y: 200 } });
  await shot(b.page, '02z-viewer-places-portrait-dark');
  await b.page.keyboard.press('Escape');
  await closed(b);

  // ---- a small picture, without text: enlarged to its minimum, the controls where its largest size puts them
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
  const least = Math.min(area.width - 32, area.height - 56 - 128) / 2;
  check(
    Math.abs(pic.width - least) < 1.5 && Math.abs(pic.height - (least * 80) / 120) < 1.5,
    `viewer: a small picture (120 × 80) opens enlarged to its minimum — ${pic.width.toFixed(1)} × ${pic.height.toFixed(1)}, its long side half the box's short side (${least.toFixed(1)})`,
  );
  const tiny = await placesOf(b.frame);
  check(
    same(large, tiny),
    `viewer: a small picture's controls where its largest size puts them — the large picture's, of the same proportions (${where(tiny)})`,
  );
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
