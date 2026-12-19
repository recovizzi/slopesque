// Check 21 of check-source.mjs: nothing of the book is in the panel's entry chunk (openspec add-book-app, « Poids du
// moteur »): no file the entry (main.tsx) reaches by static imports imports the engine or three; the book's code is
// loaded on demand, by a dynamic `import(…)`. A stylesheet is no code: the sound control's
// (`@slopesque/book-reader/control.css`) loads with every sheet of the panel (app/styles.ts). The engine's and the
// reader's own weight is checked by the engine's build (packages/book-reader/tools/built.mjs).
import path from 'node:path';
import { lineOf, stripTs } from './source-scan.mjs';

/** The panel's entry, relative to src/. */
export const ENTRY = 'main.tsx';
/** The packages that never enter the entry chunk (a subpath included). */
const HEAVY = ['@slopesque/book-reader', 'three'];

/** A static import or re-export, a type-only one left out: its specifier and where it is. */
const STATIC = /^\s*(?:import|export)(?!\s+type\b)(?:[^'";]*?\bfrom)?\s*['"]([^'"]+)['"]/gm;

/** The source file a relative import `spec` of `f` names, among `known`. */
function resolve(f, spec, known) {
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(f), spec)).replace(/\.js$/, '');
  return [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find(c => known.has(c));
}

/** The problems of `files` (paths relative to src/), `read(file)` giving a file's text: a heavy import reached
 *  statically from the entry, with the path that reaches it. */
export function entryChunkProblems(files, read, entry = ENTRY) {
  const known = new Set(files);
  if (!known.has(entry)) return [];
  const via = new Map([[entry, null]]);
  const queue = [entry];
  const out = [];
  while (queue.length) {
    const f = queue.shift();
    const code = stripTs(read(f));
    for (const m of code.matchAll(STATIC)) {
      const spec = m[1];
      if (spec.startsWith('.')) {
        const target = resolve(f, spec, known);
        if (target && !via.has(target)) {
          via.set(target, f);
          queue.push(target);
        }
      } else if (!spec.endsWith('.css') && HEAVY.some(h => spec === h || spec.startsWith(`${h}/`))) {
        const chain = [];
        for (let at = f; at; at = via.get(at)) chain.unshift(at);
        out.push(
          `${f}:${lineOf(code, m.index)}: imports ${spec} statically, in the panel's entry chunk (${chain.join(' → ')}): load the book with a dynamic import(…)`,
        );
      }
    }
  }
  return out;
}
