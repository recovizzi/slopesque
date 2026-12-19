// The binding's objects in the 3D engine's lab, read in the page: a stapled book's staples and the cover's fold round
// its sheets (the staples never appearing nor vanishing through a turn), a perfect bound book's flat spine and its pages rising at the gutter. Run by `lab.mjs`.
import { check } from '../lib.mjs';
import { api, idle, state } from './engine.mjs';

/** A stapled book's staples: their legs in the gutter of the centre spread only, their crowns on the closed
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
  await staplesThrough(page, kind, centre);
}

/** The staples through the turns onto the centre spread and off it, each way, frame by frame: the legs in view
 *  from the first quarter of a turn that uncovers them, hidden only once a leaf lies over them (sunk into the paper
 *  before that, never shown again within the turn); a page held over them: still there; the crowns with the fold as
 *  the cover opens. */
async function staplesThrough(page, kind, centre) {
  const run = (from, dir) =>
    api(
      page,
      ([p, d]) => {
        const e = window.bookLab.engine();
        const t = window.__MPH_TEST__;
        t.goToSpread(p);
        if (d === 1) e.next();
        else e.prev();
        const out = [];
        for (let i = 0; i < 150; i++) {
          t.advance(1000 / 60);
          const s = e.meshes.staples;
          const turn = e.reading.flipper.turns[0];
          const c = e.meshes.covers;
          out.push({
            p: window.bookLab.leavesCheck().p,
            legs: s.inside.visible,
            crowns: s.outside.visible,
            fold: !!c.fold?.visible,
          });
          if (!turn && i > 2) break;
        }
        return out;
      },
      [from, dir],
    );
  const flips = frames => frames.slice(1).filter((f, i) => f.legs !== frames[i].legs).length;
  const report = [];
  let ok = true;
  // onto the centre spread (each way): in view from a quarter of the turn on, to the end
  for (const [from, dir] of [
    [centre - 1, 1],
    [centre + 1, -1],
  ]) {
    const f = await run(from, dir);
    const late = f.filter(x => x.p === null || x.p >= 0.25);
    ok &&= late.every(x => x.legs) && flips(f) <= 1;
    report.push(`${from}→${from + dir}: ${late.filter(x => x.legs).length}/${late.length}`);
    await idle(page);
  }
  // off it (each way): in view until the last quarter, hidden once covered, never back within the turn
  for (const dir of [1, -1]) {
    const f = await run(centre, dir);
    const early = f.filter(x => x.p !== null && x.p <= 0.75);
    ok &&= early.every(x => x.legs) && !f.at(-1).legs && flips(f) <= 1;
    report.push(`${centre}→${centre + dir}: ${early.filter(x => x.legs).length}/${early.length}`);
    await idle(page);
  }
  // a page held over them
  await api(page, p => window.__MPH_TEST__.goToSpread(p), centre);
  await idle(page);
  const held = await api(page, () => {
    const t = window.__MPH_TEST__;
    t.simulateDrag({ side: 'right', u: 0.95, v: 0.5 }, { side: 'right', u: 0.55, v: 0.55 }, 12, false);
    const e = window.bookLab.engine();
    const legs = e.meshes.staples.inside.visible;
    const r = t.getState().pages.right;
    e.send({ type: 'up', id: 1, x: r.x + 0.55 * r.w, y: r.y + r.h / 2, t: e.clock });
    return legs;
  });
  await idle(page);
  // the cover opening: the crowns shown exactly with the fold
  const cover = await run(0, 1);
  const crowns = cover.every(x => x.crowns === x.fold) && cover[0].crowns && !cover.at(-1).crowns;
  check(
    ok && held && crowns,
    `book lab (${kind}): the staples never pop — legs in view through the turns onto and off the centre spread (${report.join(', ')}), a page held over them (${held}), the crowns riding the fold as the cover opens (${crowns})`,
  );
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
  // the checks draw beside the debugging helpers: their hit boxes (an open spread's) still drawn after them
  await api(page, () => window.__MPH_TEST__.goToSpread(2));
  await idle(page);
  const debug = await api(page, () => {
    const d = window.bookLab.debug();
    d.set({ hitBoxes: true });
    window.bookLab.engine().draw();
    const shown = d.lines.visible;
    d.set({ hitBoxes: false });
    window.bookLab.engine().draw();
    return shown;
  });
  check(debug, `book lab (${kind}): the debugging helpers still drawn after the fold's check (hit boxes ${debug})`);
  await idle(page);
}

/** A perfect bound book's flat spine: standing along the closed book's fold, under the open book; its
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
    `book lab (perfectBound): its flat spine on the closed book, under the open one; its pages rise near the gutter when open (${open.rise})`,
  );
}
