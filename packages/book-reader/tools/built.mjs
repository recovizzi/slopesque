// What the engine's build checks of its own output (build.mjs): the weight budget of the engine and of the reader, the
// licence notice of three.js kept in each file that bundles it, and the reader's own: the brand glyphs' notice kept,
// no name of the game in what the books host serves, and nothing of the Lab (development only) in it. Pure: build.mjs
// reads the files and gives the modules each build bundled.
import path from 'node:path';

/** The budget of the engine and of the reader, gzip bytes (250 KB). */
export const BUDGET = 250_000;

/** What three.js's notice says: the books host shows no other name than its authors'. */
const NOTICE = ['Three.js Authors', 'SPDX-License-Identifier: MIT'];

/** What the share menu's brand glyphs' notice says (src/standalone/share-icons.ts). */
const ICONS_NOTICE = ['Simple Icons', 'CC0-1.0'];

const kb = n => `${(n / 1000).toFixed(1)} KB`;

/** The problems of the sizes `info` (dist/reader.json as this build wrote it), `null` when it is missing. */
export function weightProblems(info, budget = BUDGET) {
  const where = 'packages/book-reader/dist/reader.json';
  if (!info) return [`${where}: missing: build the engine first (pnpm --filter @slopesque/book-reader build)`];
  const out = [];
  const engine = info.sizes?.entries?.index;
  if (!engine || typeof info.sizes.reader !== 'number')
    return [`${where}: no sizes of the engine (entries.index) or of the reader: rebuild the engine`];
  if (engine.gzip > budget)
    out.push(
      `${where}: the engine (${engine.files.join(' + ')}) weighs ${kb(engine.gzip)} gzip, over its budget of ${kb(budget)}`,
    );
  if (info.sizes.reader > budget)
    out.push(
      `${where}: the reader (reader.iife.js) weighs ${kb(info.sizes.reader)} gzip, over its budget of ${kb(budget)}`,
    );
  return out;
}

/** The problems of `files` (name → text) that must each carry three.js's licence notice: the reader and the engine
 *  chunk. */
export function licenceProblems(files) {
  const out = [];
  for (const [name, code] of Object.entries(files)) {
    const missing = NOTICE.filter(part => !code.includes(part));
    if (missing.length)
      out.push(`${name}: three.js's licence notice is missing (« ${missing.join(' », « ')} »): keep legal comments`);
  }
  return out;
}

/** The ESM entry's chunks that bundle three.js (named `engine-*` by the build), and the problem when there is none: its
 *  licence notice would go unchecked. */
export function engineChunks(info) {
  const files = (info?.sizes?.entries?.index?.files ?? []).filter(f => f.startsWith('engine-'));
  return {
    files,
    problems: files.length
      ? []
      : ["no engine-* chunk in the ESM entry: three.js's licence notice is not checked there"],
  };
}

/** The problems of the reader's files (name → text; its script carries the share menu): the brand glyphs' notice
 *  missing from the script, and any file that names the game (the books host never does). */
export function readerProblems(files) {
  const out = [];
  for (const [name, code] of Object.entries(files)) {
    if (/slopesque/i.test(code)) out.push(`${name}: names the game, which the books host never shows`);
    const missing = name.endsWith('.js') ? ICONS_NOTICE.filter(part => !code.includes(part)) : [];
    if (missing.length)
      out.push(`${name}: the brand glyphs' notice is missing (« ${missing.join(' », « ')} »): keep legal comments`);
  }
  return out;
}

/** What only the development's Lab (`?book-lab`) holds, wherever it is imported from: its sources, and Tweakpane (the
 *  web's settings panel, never a dependency of the engine). */
const LAB_ONLY = [/[\\/]src[\\/]lab[\\/]/, /[\\/]node_modules[\\/](?:tweakpane|@tweakpane[\\/][^\\/]+)[\\/]/];

/** The modules of the ESM build (its chunks as the bundler gives them: fileName, name, isEntry, imports,
 *  dynamicImports, moduleIds) that only its `lab` entry loads: those of the chunks no other entry reaches. */
export function labOnlyModules(chunks) {
  const byFile = new Map(chunks.map(c => [c.fileName, c]));
  const reach = (chunk, seen = new Set()) => {
    if (!chunk || seen.has(chunk.fileName)) return seen;
    seen.add(chunk.fileName);
    for (const f of [...chunk.imports, ...chunk.dynamicImports]) reach(byFile.get(f), seen);
    return seen;
  };
  const entries = chunks.filter(c => c.isEntry);
  const others = new Set(entries.filter(c => c.name !== 'lab').flatMap(c => [...reach(c)]));
  const lab = entries.find(c => c.name === 'lab');
  return lab ? [...reach(lab)].filter(f => !others.has(f)).flatMap(f => byFile.get(f).moduleIds) : [];
}

/** The problems of the reader's modules (`reader.iife.js`, ids as the bundler gives them, named from `root`): one of
 *  the Lab's — under src/lab/, Tweakpane, or one that only the ESM build's `lab` entry loads (`labOnly`). The books
 *  host serves this file and a downloaded book carries it: the Lab stays in development. */
export function labProblems(readerModules, labOnly, root) {
  const only = new Set(labOnly);
  return readerModules
    .filter(id => only.has(id) || LAB_ONLY.some(re => re.test(id)))
    .map(
      id =>
        `dist/reader.iife.js: bundles ${path.relative(root, id.replace(/^\0/, '')).replaceAll('\\', '/')}, the Lab's (development only): the reader of a published or downloaded book never carries it`,
    );
}
