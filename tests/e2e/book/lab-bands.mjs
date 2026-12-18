// The pages along the binding in the 3D engine's lab at each quality level (R4-03), read with the blocks of pages and
// without them (`bookLab.bandsCheck`): the blocks lie under their top pages, hiding them changes no pixel there — a
// block showing through between two columns of a coarse page grid drew pale bands along the inner side of the pages.
// Open spreads (the second, the middle, the last but one) and a turn from the second, at its middle; then, as a proof
// that the check sees them, the blocks following the smooth curve again (the old shape) at the low level — not for a
// perfect bound book: its glued pages rise near the gutter, over the block whatever its shape. Run by `lab.mjs` on
// each binding; the level put back to high.
import { check } from '../lib.mjs';

const api = (page, fn, arg) => page.evaluate(fn, arg);
const idle = page => api(page, () => window.__MPH_TEST__.whenIdle());

/** The bands at a spread, or in the middle of a turn from it. */
async function bandsAt(page, position, turning) {
  await api(page, p => window.__MPH_TEST__.goToSpread(p), position);
  await idle(page);
  const r = await api(
    page,
    t => {
      if (t) {
        window.bookLab.engine().next();
        window.__MPH_TEST__.advance(380);
      }
      return window.bookLab.bandsCheck();
    },
    turning,
  );
  await idle(page);
  return r;
}

export async function bands(page, kind) {
  const leaves = await api(page, () => window.bookLab.engine().dims.leaves);
  const seen = [];
  for (const level of ['high', 'medium', 'low']) {
    await api(page, q => window.bookLab.engine().setQuality(q), level);
    for (const [p, turning] of [
      [2, false],
      [Math.floor(leaves / 2), false],
      [leaves - 2, false],
      [2, true],
    ]) {
      const r = await bandsAt(page, p, turning);
      seen.push({ level, at: `${p}${turning ? ' turning' : ''}`, changed: r.changed, pixels: r.pixels });
    }
  }
  // the old shape: the blocks' top along the smooth curve (as many columns as pixels)
  const glued = kind === 'perfectBound';
  const control = await api(page, async () => {
    const e = window.bookLab.engine();
    const before = e.afterPose;
    e.afterPose = () => {
      before?.();
      for (const b of [e.meshes.blocks.left, e.meshes.blocks.right]) b.material.mph.uColumns.value = 1e4;
    };
    window.__MPH_TEST__.goToSpread(2);
    await window.__MPH_TEST__.whenIdle();
    const r = window.bookLab.bandsCheck();
    e.afterPose = before;
    return r;
  });
  await api(page, () => window.bookLab.engine().setQuality('high'));
  await idle(page);
  const worst = seen.reduce((a, b) => (b.changed > a.changed ? b : a));
  check(
    worst.changed === 0 && (glued || control.changed > 0),
    `book lab (${kind}): no block showing through the pages along the binding at any level (${seen.length} pictures, ${worst.changed} pixel(s) at most — ${worst.level}, ${worst.at}); the old blocks' shape, read the same way in low: ${control.changed} pixel(s) of bands${glued ? ' (none expected: its pages rise near the gutter)' : ''}`,
  );
}
