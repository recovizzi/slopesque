// Check 18 of check-source.mjs: a feature imports another feature through its top-level files only (its public
// surface: `features/<f>/open.ts`, `api.ts`, `store.ts`, an `index.ts`…), never a file inside one of its sub-folders. A
// pair that stays is a named exception, CROSS_IMPORTS in source-allowlist.mjs: { 'features/a': { 'features/b/sub':
// why } }, a list that only shrinks (an exception no import uses fails). The targets that a boundary of their own
// already governs are left to it — the applications mode (13), the Texte riche (12), the card table (15), the drawing
// editor and the folders of its app imported by their entry (11), Ma Petite Histoire (20) — as are the tests, which may
// reach inside.
import { importsOf } from './draw-boundaries.mjs';

const FEATURES = 'features/';
/** The targets another check governs, each with a rule more precise than this one. */
const GOVERNED = [
  'features/apps',
  'features/richtext',
  'features/cards',
  'features/draw/editor',
  'features/draw/app/export',
  'features/draw/app/storage',
  'features/book',
];
const within = (target, root) => target === root || target.startsWith(`${root}/`);
const isTest = f => /\.test\.tsx?$/.test(f);
const featureOf = f => (f.startsWith(FEATURES) ? f.split('/').slice(0, 2).join('/') : null);

/** The file an import names (`.js` extension, extensionless file, or folder entry), as a path relative to src/. */
function resolve(target, fileSet) {
  const bare = target.replace(/\.(?:js|tsx?)$/, '');
  return (
    [`${bare}.ts`, `${bare}.tsx`, `${bare}/index.ts`, `${bare}/index.tsx`, target].find(c => fileSet.has(c)) ?? target
  );
}

/** The problems of `files` (paths relative to src/), `read(file)` giving a file's text; `allowed`: { 'features/a': {
 *  'features/b/sub': why } }. */
export function featureImportProblems(files, read, allowed = {}) {
  const out = [],
    used = new Set(),
    fileSet = new Set(files);
  for (const f of files) {
    const from = featureOf(f);
    if (!from || !/\.tsx?$/.test(f) || isTest(f)) continue;
    for (const { line, target } of importsOf(f, read(f))) {
      const to = target && featureOf(target);
      if (!to || to === from || target.endsWith('.css') || GOVERNED.some(g => within(target, g))) continue;
      const file = resolve(target, fileSet),
        dir = file.slice(0, file.lastIndexOf('/'));
      if (dir === to) continue; // a top-level file: the feature's public surface
      const why = allowed[from]?.[dir];
      if (why) used.add(`${from}\n${dir}`);
      else
        out.push(
          `${f}:${line}: imports ${target}, inside ${dir}/: a feature imports another through its top-level files (${to}/<file>), or the pair is a named exception (CROSS_IMPORTS in scripts/source-allowlist.mjs)`,
        );
    }
  }
  for (const [from, pairs] of Object.entries(allowed))
    for (const [dir, why] of Object.entries(pairs)) {
      const where = `scripts/source-allowlist.mjs: CROSS_IMPORTS ${from} -> ${dir}`;
      if (!used.has(`${from}\n${dir}`)) out.push(`${where} matches nothing any more: remove it`);
      else if (typeof why !== 'string' || !why.trim()) out.push(`${where} has no reason: say why, in one line`);
    }
  return out;
}
