// Check 15 of check-source.mjs: the card table's boundary (openspec ui-library: the table's pieces stay in
// features/cards/ until another feature needs them). features/cards/ and the shell (app/, the ?kit page) share its inner
// files; every other feature — the Paquets de cartes app — reaches it through its faces only (features/cards/faces: a
// card, a back, a trump and its shapes, a seat's pill), never a game's folder or the common table.
import { importsOf } from './draw-boundaries.mjs';

const CARDS = 'features/cards';
const PUBLIC = `${CARDS}/faces`;
const MAY_REACH_INSIDE = [`${CARDS}/`, 'app/'];

/** The problems of `files` (paths relative to src/), `read(file)` giving a file's text. */
export function cardsBoundaryProblems(files, read) {
  const out = [];
  for (const f of files) {
    if (!/\.tsx?$/.test(f) || MAY_REACH_INSIDE.some(p => f.startsWith(p))) continue;
    for (const { line, target } of importsOf(f, read(f))) {
      if (!target || !(target === CARDS || target.startsWith(`${CARDS}/`))) continue;
      const bare = target.replace(/\.(tsx?|js)$/, '').replace(/\/index$/, '');
      if (bare === PUBLIC) continue;
      out.push(
        `${f}:${line}: imports ${target}: outside features/cards/ and app/, the card table is reached through features/cards/faces`,
      );
    }
  }
  return out;
}
