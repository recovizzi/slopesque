// A turn in the 3D engine's lab measured frame by frame (`bookLab.leavesCheck`: the leaves as the engine's materials
// place them): never under the page below, no opening at the gutter, coming down from its middle on, close to the
// page in its last tenth. Run by `lab.mjs` on each binding.
import { check } from '../lib.mjs';

const api = (page, fn, arg) => page.evaluate(fn, arg);
const idle = page => api(page, () => window.__MPH_TEST__.whenIdle());

/** A turn each way from a middle spread, measured at every frame (1/60 s) as the engine's materials place the leaves;
 *  then forward again, drawn, the gutter read (`gutterFrames`). */
export async function turnFrames(page, kind) {
  for (const dir of [1, -1]) {
    await api(page, p => window.__MPH_TEST__.goToSpread(p), 4);
    await idle(page);
    const frames = await api(
      page,
      d => {
        const e = window.bookLab.engine();
        if (d === 1) e.next();
        else e.prev();
        const out = [];
        for (let i = 0; i < 120; i++) {
          e.tick(1000 / 60);
          const c = window.bookLab.leavesCheck();
          out.push(c);
          if (c.p === null && out.some(f => f.p !== null)) break;
        }
        return out;
      },
      dir,
    );
    if (dir === 1) await gutterFrames(page, kind, frames.length);
    await idle(page);
    const turning = frames.filter(f => f.p !== null);
    const under = Math.max(...frames.map(f => f.under));
    const gap = Math.max(...frames.map(f => f.gap));
    const after = turning.filter(f => f.p >= 0.5);
    const peak = Math.max(...after.map(f => f.standing));
    const rise = Math.max(0, ...after.slice(1).map((f, i) => f.standing - after[i].standing));
    const late = Math.max(...after.filter(f => f.p >= 0.9).map(f => f.standing));
    check(
      turning.length > 30 && under <= 0.001 && gap <= 0.001 && rise < 0.01 && late < 0.15 * peak,
      `book lab (${kind}): a turn ${dir === 1 ? 'forward' : 'back'}, ${turning.length} frames: never under the page below (${under.toFixed(4)} cm), no opening at the gutter (${gap.toFixed(4)} cm), coming down from its middle (rising ${rise.toFixed(3)} cm at most), ${late.toFixed(2)} cm up in its last tenth (of ${peak.toFixed(2)})`,
    );
  }
}

/** The forward turn again, drawn while the gutter shows (every third frame as the page lifts — later it stands over
 *  the gutter, its own pictures there —, each of its last twelve frames and of the six after): the background never
 *  shows at the gutter (no pixel of it within ΔE2000 3 of the background's colour). */
async function gutterFrames(page, kind, length) {
  await api(page, p => window.__MPH_TEST__.goToSpread(p), 4);
  await idle(page);
  const nearest = await api(
    page,
    n => {
      const e = window.bookLab.engine();
      e.next();
      const out = [];
      for (let i = 0; i < n + 6; i++) {
        if (i < n - 12 && (i % 3 !== 0 || i > 0.4 * n)) e.tick(1000 / 60);
        else {
          window.__MPH_TEST__.advance(1000 / 60);
          out.push(window.bookLab.gutterCheck().nearest);
        }
      }
      return out;
    },
    length,
  );
  await idle(page);
  const least = Math.min(...nearest);
  check(
    least > 3,
    `book lab (${kind}): the gutter in ${nearest.length} pictures of a turn and after it, never the background (ΔE2000 ${least.toFixed(1)} at least)`,
  );
}
