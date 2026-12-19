// Comment check of a package (run by its `lint` next to check-size.mjs): the comments of every source file of the
// folder it runs in describe the code, never its history — no task identifier, round (or its identifier), wave,
// milestone, mockup repository, « Moved from <file> » or « § n.n » reference (comments.mjs). The spec identifiers
// F-, T- and D- are allowed: they lead to a requirement in openspec/. A true exception is named below, with its file
// and its reason. `tools/` also checks the `#` comments of the workflows and of infra/.
// Usage, from a package: node ../../tools/check-comments.mjs
import fs from 'node:fs';
import path from 'node:path';
import { RULES, historyIn } from './comments.mjs';

const SOURCE = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|css)$/;
const SKIPPED = new Set(['node_modules', 'dist', '.turbo', 'drizzle', 'coverage', '.cache']);

/** A file that may keep a kind of history: { 'path from the repository root': { rule: why } }. */
const EXCEPTIONS = /** @type {Record<string, Record<string, string>>} */ ({});

/** TEMPORARY, to remove once the session lot is merged: files of another lot still holding « § n.n » references. */
const PENDING_SWEEP = [
  'apps/web/src/features/book/finish/Finish.tsx',
  'apps/web/src/features/book/storage/render-cache.ts',
  'packages/book/src/print-check/zones.ts',
  'packages/book/src/structure.ts',
];
for (const f of PENDING_SWEEP) EXCEPTIONS[f] = { 'section-ref': 'cleaned by the session lot, merged next' };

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
// `tools/` also checks the `#` comments of the workflows and the shell scripts of infra/.
if (path.basename(root) === 'tools') {
  const extra = [
    ...fs.readdirSync(path.join(repo, '.github/workflows')).map(n => `.github/workflows/${n}`),
    ...fs.readdirSync(path.join(repo, 'infra')).map(n => `infra/${n}`),
  ].filter(r => /\.(ya?ml|sh)$/.test(r));
  for (const rel of extra)
    fs.readFileSync(path.join(repo, rel), 'utf8')
      .split('\n')
      .forEach((text, i) => {
        if (!/^\s*#(?!!)/.test(text)) return;
        for (const r of RULES)
          if (r.regex.test(text) && !(r.notIn && r.notIn.test(rel)))
            errors.push(`${rel}:${i + 1}: ${r.why} (${r.rule}) in a comment: describe the code as it is`);
      });
}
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
