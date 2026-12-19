// Coming back in the 3D engine's lab: the book opened, a page turned over the endpaper, then back to the endpaper and
// to the cover — and the same through the middle of the book —, read frame by frame: every texture the two spreads of
// a turn show is on the GPU in full when the turn starts and stays the same texture to its end (a picture loading
// again, or made small while in view, gets another). The hard cover in 3072 px, where the lab's 256 MB cannot hold one
// turn's pictures at their own size: they are decoded smaller (`textureScale`) rather than one of them reloading in
// view; the two others in the lab's own pictures, 2048 px (the budget does not depend on the binding). On a small
// page (`small`): the textures do not depend on it. Run by `lab.mjs` on each binding.
import { check } from '../lib.mjs';
import { api, idle, small } from './engine.mjs';

/** One turn from `from`, each frame's textures of its two spreads: the ones not in full at its start, the ones
 *  changed since. */
const turn = (page, from, dir) =>
  api(
    page,
    async ([p, d]) => {
      const t = window.__MPH_TEST__;
      const e = window.bookLab.engine();
      const keys = [...new Set([...window.bookLab.seenAt(p), ...window.bookLab.seenAt(p + d)])];
      const start = t.getState();
      const missing = keys.filter(k => start.textures[k] !== 'full');
      if (d === 1) e.next();
      else e.prev();
      const changed = new Set();
      for (let i = 0; i < 150; i++) {
        t.advance(1000 / 60);
        // the decoding is real: let it run as the turn goes on
        await new Promise(r => setTimeout(r, 10));
        const s = t.getState();
        for (const k of keys) if (s.textureIds[k] !== start.textureIds[k]) changed.add(k);
        if (!s.turning && i > 2) break;
      }
      return { missing, changed: [...changed] };
    },
    [from, dir],
  );

/** The lab's book shown again in pictures of `side` px (a new engine). */
async function reopen(page, side) {
  await api(
    page,
    n => {
      window.labWas = window.bookLab.engine();
      window.bookLab.open({ side: n });
    },
    side,
  );
  await page.waitForFunction(() => window.bookLab.engine() && window.bookLab.engine() !== window.labWas);
  await idle(page);
}

export const noReload = (page, kind) => small(page, () => travel(page, kind));

async function travel(page, kind) {
  // the texture budget does not depend on the binding: the very large pages on the hard cover only
  const large = kind === 'hardcover';
  if (large) await reopen(page, 3072);
  const leaves = await api(page, () => window.bookLab.engine().dims.leaves);
  const mid = Math.floor(leaves / 2);
  const route = [
    [0, 1],
    [1, 1],
    [2, -1],
    [1, -1],
    [mid, 1],
    [mid + 1, -1],
    [mid, -1],
  ];
  const bad = [];
  for (const [from, dir] of route) {
    await api(page, p => window.__MPH_TEST__.goToSpread(p), from);
    await idle(page);
    const r = await turn(page, from, dir);
    if (r.missing.length || r.changed.length)
      bad.push(
        `${from}→${from + dir}: ${[...r.missing.map(k => `${k} not full`), ...r.changed.map(k => `${k} reloaded`)].join(', ')}`,
      );
    await idle(page);
  }
  const scale = (await api(page, () => window.__MPH_TEST__.getState())).textureScale;
  check(
    bad.length === 0 && (!large || scale < 1),
    `book lab (${kind}${large ? ', 3072 px' : ''}): no picture loads in view through ${route.length} turns — the cover, a page over the endpaper, back to it and to the cover, the middle of the book (${bad.join(' · ') || 'none'})${large ? `; the full pictures decoded at ${(scale * 100).toFixed(0)} % to fit 256 MB` : ''}`,
  );
  if (large) await reopen(page, 2048);
}
