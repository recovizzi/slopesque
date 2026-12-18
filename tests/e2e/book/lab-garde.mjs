// The gardes in the 3D engine's lab, frame by frame (R5-01): the front one — the cover opened, a page turned over it,
// then back to it — and the back one the same way from the closed back cover. At every frame, wherever no sheet rests
// on the garde, nothing but a turning leaf lies over it (`bookLab.gardeCheck`: the picture read with what lies over the
// garde, then the garde alone): the block of the sheets leaving it drew its top there until it had settled after the
// turn, and the garde seemed to load as each turn ended. And its texture stays the same one, in full, all along (a
// picture loading again gets another). Run by `lab.mjs` on each binding.
import { check } from '../lib.mjs';

const api = (page, fn, arg) => page.evaluate(fn, arg);
const idle = page => api(page, () => window.__MPH_TEST__.whenIdle());

/** Frames after a turn landed: the blocks settle in 150 ms. */
const AFTER = 20;
/** The page read smaller: each frame is drawn three times (SwiftShader). */
const SMALL = { width: 560, height: 400 };

/** One turn, frame by frame until `AFTER` frames past its end: the garde's frames read, those covered, its texture's
 *  changes. */
const turn = (page, side, dir) =>
  api(
    page,
    async ([s, d, frames]) => {
      const t = window.__MPH_TEST__;
      const e = window.bookLab.engine();
      const key = s === 'front' ? 'endpaper-front' : 'endpaper-back';
      const start = t.getState().textureIds[key];
      if (d === 1) e.next();
      else e.prev();
      const r = { read: 0, covered: [], texture: [] };
      for (let i = 0, after = 0; i < 300 && after < frames; i++) {
        t.advance(1000 / 60);
        await new Promise(ok => setTimeout(ok, 5));
        const st = t.getState();
        if (st.textures[key] !== 'full' || st.textureIds[key] !== start) r.texture.push(i);
        const g = window.bookLab.gardeCheck(s);
        if (g) {
          r.read++;
          if (g.covered > 0) r.covered.push(`${i}: ${g.covered}/${g.pixels} px, ${g.worst}`);
        }
        if (!st.turning && i > 2) after++;
      }
      return r;
    },
    [side, dir, AFTER],
  );

export async function gardes(page, kind) {
  const size = page.viewportSize();
  await page.setViewportSize(SMALL);
  await idle(page);
  const leaves = await api(page, () => window.bookLab.engine().dims.leaves);
  const routes = { front: [0, [1, 1, -1]], back: [leaves, [-1, -1, 1]] };
  const bad = [];
  let read = 0;
  for (const [side, [from, dirs]] of Object.entries(routes)) {
    await api(page, p => window.__MPH_TEST__.goToSpread(p), from);
    await idle(page);
    for (const dir of dirs) {
      const r = await turn(page, side, dir);
      read += r.read;
      const at = list => `${list.length} frame(s), the first ${list.slice(0, 3).join(' · ')}`;
      if (r.covered.length) bad.push(`${side} garde, turn ${dir}: covered in ${at(r.covered)}`);
      if (r.texture.length) bad.push(`${side} garde, turn ${dir}: its texture changed in ${at(r.texture)}`);
      await idle(page);
    }
  }
  await page.setViewportSize(size);
  await idle(page);
  check(
    bad.length === 0 && read > 40,
    `book lab (${kind}): the gardes like pages — cover opened, a page over the garde and back, front and back: nothing but a turning leaf over them, their texture the same in full, ${read} frames read (${bad.join(' — ') || 'none covered'})`,
  );
}
