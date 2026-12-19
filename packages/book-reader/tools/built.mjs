// What the engine's build checks of its own output (build.mjs): the weight budget of the engine and of the reader, and
// the licence notice of three.js kept in each file that bundles it. Pure: build.mjs reads the files.

/** The budget of the engine and of the reader, gzip bytes (250 KB). */
export const BUDGET = 250_000;

/** What three.js's notice says: the books host shows no other name than its authors'. */
const NOTICE = ['Three.js Authors', 'SPDX-License-Identifier: MIT'];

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
