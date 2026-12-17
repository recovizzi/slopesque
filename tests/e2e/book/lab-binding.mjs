// The binding's objects in the 3D engine's lab, read in the page: a stapled book's staples and the cover's fold round
// its sheets, a perfect bound book's flat spine and its pages rising at the gutter. Run by `lab.mjs`.
import { check } from '../lib.mjs';

const api = (page, fn, arg) => page.evaluate(fn, arg);
const state = page => api(page, () => window.__MPH_TEST__.getState());
const idle = page => api(page, () => window.__MPH_TEST__.whenIdle());

/** A stapled book's staples (R2B-03): their legs in the gutter of the centre spread only, their crowns on the closed
 *  book's fold; a book of another binding has none. */
export async function staples(page, stapled) {
  const seen = async n => {
    await api(page, p => window.__MPH_TEST__.goToSpread(p), n);
    await idle(page);
    return api(page, () => {
      const { staples: s, covers: c } = window.bookLab.engine().meshes;
      const fold = c.kind === 'soft' && !!c.fold?.visible;
      return s && { inside: s.inside.visible, outside: s.outside.visible, count: s.crowns.length, fold };
    });
  };
  const centre = await api(page, () => Math.floor(window.bookLab.engine().dims.sheets / 2) + 1);
  const [mid, near, closed] = [await seen(centre), await seen(centre - 1), await seen(0)];
  const kind = (await state(page)).binding.kind;
  if (!stapled) {
    check(mid === null, `book lab (${kind}): no staples`);
    return;
  }
  check(
    mid?.count === 2 && mid.inside && !mid.outside && !near.inside && closed.outside && !closed.inside,
    `book lab (${kind}): two staples, their legs at the centre spread (${centre}) only, their crowns on the closed book's fold`,
  );
  check(closed.fold && !mid.fold, `book lab (${kind}): the cover's fold round the closed book's sheets only`);
  await foldColours(page, kind);
}

/** The closed stapled book turned to show its fold (`bookLab.foldCheck`): seen from its spine, the staples change no
 *  colour off their wire (mean ΔE2000 ≤ 1); turned three quarters, the fold by the cover continues it (≤ 6). */
async function foldColours(page, kind) {
  const seen = (yaw, pitch) =>
    api(
      page,
      ([y, p]) => {
        window.bookLab.engine().reading.rotation = { yaw: y, pitch: p, spin: null, settle: null };
        window.__MPH_TEST__.advance(0);
        return window.bookLab.foldCheck();
      },
      [yaw, pitch],
    );
  const [spine, turned] = [await seen(Math.PI / 2, 0), await seen(1.25, 0.2)];
  await seen(0, 0);
  check(
    spine.staples <= 1 && turned.edge <= 6,
    `book lab (${kind}): no halo round the staples (ΔE2000 ${spine.staples.toFixed(2)} on ${spine.points} points of the fold off their wire), the fold continuing the cover (${turned.edge.toFixed(2)})`,
  );
}

/** A perfect bound book's flat spine (R2B-02): standing along the closed book's fold, under the open book; its
 *  pages rising near the gutter when open. */
export async function gluedSpine(page) {
  const seen = async n => {
    await api(page, p => window.__MPH_TEST__.goToSpread(p), n);
    await idle(page);
    return api(page, () => {
      const e = window.bookLab.engine();
      const c = e.meshes.covers;
      return { spine: c.kind === 'soft' && !!c.spine?.visible, rise: e.meshes.sheets[3].material.mph.uRise.value };
    });
  };
  const [closed, open] = [await seen(0), await seen(5)];
  check(
    closed.spine && !open.spine && closed.rise === 0 && open.rise > 0,
    `book lab (perfectbound): its flat spine on the closed book, under the open one; its pages rise near the gutter when open (${open.rise})`,
  );
}
