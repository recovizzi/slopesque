// Back to the front garde in any reader in its test mode (`window.__MPH_TEST__`: the panel's preview, the single HTML
// file — the published reader's bundle): the first spread's garde read on the canvas, then the page lying over it turned
// back by a drag, frame by frame: once the page has landed, the garde no longer changes (R5-01: the block of the sheet
// leaving it covered it until the block had settled, and it seemed to load). The lab reads every frame of the turn too
// (`lab-garde.mjs`).
import { check } from '../lib.mjs';

/** A channel's change past this, the garde changed after the page landed (the rounding of a same picture: 1; a plain
 *  garde, the fixture's, against the block's paper that covered it: 6). */
const POP = 2;

/** `canvas`: the reader's canvas in `frame` (a page or a frame). */
export async function gardeReturn(frame, label, canvas = 'canvas') {
  const r = await frame.evaluate(async selector => {
    const api = window.__MPH_TEST__;
    const canvas = document.querySelector(selector);
    const copy = new OffscreenCanvas(canvas.width, canvas.height);
    const g = copy.getContext('2d', { willReadFrequently: true });
    const k = canvas.width / canvas.getBoundingClientRect().width;
    api.goToSpread(1);
    await api.whenIdle();
    const rect = api.getState().pages.left;
    // a grid of points over most of the garde, in the canvas's pixels
    const points = [];
    for (let i = 1; i < 6; i++)
      for (let j = 1; j < 6; j++)
        points.push([
          Math.round((rect.x + rect.w * (0.1 + (0.8 * i) / 6)) * k),
          Math.round((rect.y + (rect.h * j) / 6) * k),
        ]);
    const read = () => {
      g.drawImage(canvas, 0, 0);
      return points.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data.subarray(0, 3)]);
    };
    api.goToSpread(2);
    await api.whenIdle();
    api.simulateDrag({ side: 'left', u: 0.9, v: 0.5 }, { side: 'right', u: 0.9, v: 0.5 }, 12);
    const after = [];
    for (let i = 0; i < 300 && after.length < 20; i++) {
      api.advance(1000 / 60);
      await new Promise(ok => setTimeout(ok, 5));
      if (!api.getState().turning) after.push(read());
    }
    const last = after.at(-1);
    let pop = 0;
    for (const f of after) f.forEach((p, n) => p.forEach((c, ch) => (pop = Math.max(pop, Math.abs(c - last[n][ch])))));
    return { pop, position: api.getState().position, frames: after.length };
  }, canvas);
  check(
    r.position === 1 && r.frames === 20 && r.pop <= POP,
    `${label}: back to the garde, it no longer changes once the page has landed (${r.pop} / 255 at most over ${r.frames} frames, ≤ ${POP})`,
  );
}
