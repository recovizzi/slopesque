// A turn in the 3D engine's lab measured frame by frame (`bookLab.leavesCheck`: the leaves as the engine's materials
// place them): never under the page below, no opening at the gutter, coming down from its middle on, close to the
// page in its last tenth. Run by `lab.mjs` on each binding; on the first, the curves those checks trust in their
// TypeScript drawn by the same GLSL: the curl's and the gutter's two copies run on the GPU and compared
// (`bookLab.curlCheck`, `bookLab.gutterShapeCheck`; spec « Deux copies équivalentes de la courbure »).
import { check } from '../lib.mjs';
import { api, idle } from './engine.mjs';

/** A turn each way from a middle spread, measured at every frame (1/60 s) as the engine's materials place the leaves;
 *  then forward again, drawn, the gutter read (`gutterFrames`). */
export async function turnFrames(page, kind) {
  if (kind === 'hardcover') await copies(page);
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
 *  shows at the gutter (no pixel of it within ΔE2000 3 of the background's colour), and no dark slit along it (its
 *  darkest pixel at most 25 L* under the pages 8 px beside it: a slit drawn by a landing fold measured ~69, the
 *  gutter's soft shadow 12 at most). */
async function gutterFrames(page, kind, length) {
  await api(page, p => window.__MPH_TEST__.goToSpread(p), 4);
  await idle(page);
  const seen = await api(
    page,
    n => {
      const e = window.bookLab.engine();
      e.next();
      const out = [];
      for (let i = 0; i < n + 6; i++) {
        if (i < n - 12 && (i % 3 !== 0 || i > 0.4 * n)) e.tick(1000 / 60);
        else {
          window.__MPH_TEST__.advance(1000 / 60);
          const g = window.bookLab.gutterCheck();
          out.push({ frame: i - n, nearest: g.nearest, slit: g.slit });
        }
      }
      return out;
    },
    length,
  );
  await idle(page);
  const least = Math.min(...seen.map(f => f.nearest));
  const end = seen.filter(f => f.frame >= -12);
  const slit = Math.max(...seen.map(f => f.slit));
  check(
    least > 3 && slit <= 25,
    `book lab (${kind}): the gutter in ${seen.length} pictures of a turn (${end.length} from its last twelve frames to six after), never the background (ΔE2000 ${least.toFixed(1)} at least), no slit (${slit.toFixed(1)} L* at most)`,
  );
}

/** The GLSL copies of the curl and of the gutter (a leaf's height across it, a block's top dipping with its page)
 *  against their TypeScript, on the GPU: their largest gap under 1e-3 cm. */
async function copies(page) {
  const r = await api(page, () => ({ curl: window.bookLab.curlCheck(), gutter: window.bookLab.gutterShapeCheck() }));
  const cm = x => x?.maxError.toExponential(2);
  const ok = r.curl?.maxError < 1e-3 && r.gutter?.maxError < 1e-3;
  check(
    ok,
    `book lab: the GLSL copies as their TypeScript — the curl ${cm(r.curl)} cm at most (${r.curl?.folds} folds × ${r.curl?.points} points), the gutter ${cm(r.gutter)} cm (${r.gutter?.shapes} shapes × ${r.gutter?.points} points)${ok ? '' : `; the worst: ${JSON.stringify([r.curl?.worst, r.gutter?.worst])}`}`,
  );
}
