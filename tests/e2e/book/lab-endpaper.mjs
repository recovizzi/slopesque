// The endpapers in the 3D engine's lab, frame by frame: the front one — the cover opened, a page turned over it, then back
// to it — and the back one the same way from the closed back cover. At every frame, wherever no sheet rests on the
// endpaper, nothing but a turning leaf lies over it: the block of the sheets leaving it drew its top there until it had
// settled after the turn, and the endpaper seemed to load as each turn ended. Read by its pixels on the hard cover
// (`bookLab.endpaperCheck`: the picture with what lies over the endpaper, then the endpaper alone: each frame drawn three
// times), by the book's pose on the two others (`bookLab.endpaperPose`: its side's block or a sheet at rest drawn over
// it, nothing more drawn); on a small page (`small`). The witness: the same return to the front endpaper with the blocks
// posed by their old rule (`bookLab.endpaperWitness`) must be seen covered — not on the perfect bound sample, whose block
// of one sheet is too thin to be drawn. And the endpaper's texture stays the same one, in full, all along (a picture
// loading again gets another). Run by `lab.mjs` on each binding.
import { check } from '../lib.mjs';
import { api, idle, small } from './engine.mjs';

/** Frames after a turn landed: the blocks settle in 150 ms. */
const AFTER = 20;
/** How each binding's endpaper is read, and whether the witness can show there. */
const HOW = {
  hardcover: { pixels: true, witness: true },
  stapled: { pixels: false, witness: true },
  perfectBound: { pixels: false, witness: false },
};

/** One turn, frame by frame until `AFTER` frames past its end: the endpaper's frames read, those covered, its texture's
 *  changes. */
const turn = (page, side, dir, pixels) =>
  api(
    page,
    async ([s, d, frames, px]) => {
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
        if (px) {
          const g = window.bookLab.endpaperCheck(s);
          if (g) {
            r.read++;
            if (g.covered > 0) r.covered.push(`${i}: ${g.covered}/${g.pixels} px, ${g.worst}`);
          }
        } else {
          const g = window.bookLab.endpaperPose(s);
          if (g) {
            r.read++;
            if (g.block || g.resting.length)
              r.covered.push(`${i}: ${g.block ? 'block' : ''} ${g.resting.join(' ')}`.trim());
          }
        }
        if (!st.turning && i > 2) after++;
      }
      return r;
    },
    [side, dir, AFTER, pixels],
  );

/** Back to the front endpaper from spread 2 with the old blocks: the frames seen covered. */
async function witness(page, pixels) {
  await api(page, () => window.__MPH_TEST__.goToSpread(2));
  await idle(page);
  await api(page, () => window.bookLab.endpaperWitness(true));
  const r = await turn(page, 'front', -1, pixels);
  await api(page, () => window.bookLab.endpaperWitness(false));
  await idle(page);
  return r.covered.length;
}

export const endpapers = (page, kind) => small(page, () => watch(page, kind));

async function watch(page, kind) {
  const how = HOW[kind];
  const leaves = await api(page, () => window.bookLab.engine().dims.leaves);
  const routes = { front: [0, [1, 1, -1]], back: [leaves, [-1, -1, 1]] };
  const bad = [];
  let read = 0;
  for (const [side, [from, dirs]] of Object.entries(routes)) {
    await api(page, p => window.__MPH_TEST__.goToSpread(p), from);
    await idle(page);
    for (const dir of dirs) {
      const r = await turn(page, side, dir, how.pixels);
      read += r.read;
      const at = list => `${list.length} frame(s), the first ${list.slice(0, 3).join(' · ')}`;
      if (r.covered.length) bad.push(`${side} endpaper, turn ${dir}: covered in ${at(r.covered)}`);
      if (r.texture.length) bad.push(`${side} endpaper, turn ${dir}: its texture changed in ${at(r.texture)}`);
      await idle(page);
    }
  }
  const seen = how.witness ? await witness(page, how.pixels) : null;
  check(
    bad.length === 0 && read > 40 && (seen === null || seen > 0),
    `book lab (${kind}): the endpapers like pages, read by ${how.pixels ? 'their pixels' : 'the book’s pose'} — cover opened, a page over the endpaper and back, front and back: nothing but a turning leaf over them, their texture the same in full, ${read} frames read (${bad.join(' — ') || 'none covered'}); the old blocks ${seen === null ? 'too thin to show (no witness)' : `seen over the endpaper in ${seen} frame(s)`}`,
  );
}
