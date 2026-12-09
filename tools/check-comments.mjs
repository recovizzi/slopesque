// Comment check of a package (run by its `lint` next to check-size.mjs): the comments of every source file of the
// folder it runs in describe the code, never its history — no task identifier, round, wave, milestone, mockup
// repository or « Moved from <file> » (comments.mjs). A true exception is named below, with its file and its reason.
// Usage, from a package: node ../../tools/check-comments.mjs
import fs from 'node:fs';
import path from 'node:path';
import { historyIn } from './comments.mjs';

const SOURCE = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|css)$/;
const SKIPPED = new Set(['node_modules', 'dist', '.turbo', 'drizzle', 'coverage', '.cache']);

/** A file that may keep a kind of history: { 'path from the repository root': { rule: why } }. */
const EXCEPTIONS = /** @type {Record<string, Record<string, string>>} */ ({});

const root = process.cwd();
const repo = path.resolve(import.meta.dirname, '..');
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIPPED.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (SOURCE.test(e.name)) files.push(p);
  }
})(root);

const errors = [];
for (const f of files) {
  const rel = path.relative(repo, f);
  for (const { line, rule, why } of historyIn(rel, fs.readFileSync(f, 'utf8')))
    if (!EXCEPTIONS[rel]?.[rule])
      errors.push(`${rel}:${line}: ${why} (${rule}) in a comment: describe the code as it is, or delete the comment`);
}
if (errors.length) {
  console.error(errors.map(e => `✗ ${e}`).join('\n'));
  process.exit(1);
}
console.log(`✓ comments: ${files.length} files of ${path.basename(root)}, no history in them`);
