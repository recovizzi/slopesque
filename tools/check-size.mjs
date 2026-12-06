// File size check of a package (run by its `lint`, so by `pnpm check`; openspec refactor-architecture, decisions 5
// and 10): every source file of the folder it runs in (sources, tests, scripts, configuration) has at most 300
// lines, unless a `size-exception: <why>` comment in its first lines says why it may not be split.
// Usage, from a package: node ../../tools/check-size.mjs
import fs from 'node:fs';
import path from 'node:path';

const MAX_LINES = 300;
const HEAD = 5; // the lines where a `size-exception:` comment is looked for
const SOURCE = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|css)$/;
const SKIPPED = new Set(['node_modules', 'dist', '.turbo', 'drizzle', 'coverage', '.cache']); // .cache: built pages (the ?kit capture's)

const root = process.cwd();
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
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  const count = lines.at(-1) === '' ? lines.length - 1 : lines.length;
  if (count > MAX_LINES && !lines.slice(0, HEAD).some(l => l.includes('size-exception:')))
    errors.push(
      `${path.relative(root, f)}: ${count} lines (max ${MAX_LINES}): split it by responsibility, or justify it in a \`size-exception:\` comment at its top`,
    );
}
if (errors.length) {
  console.error(errors.map(e => `✗ ${e}`).join('\n'));
  process.exit(1);
}
console.log(`✓ file sizes: ${files.length} files of ${path.basename(root)}, ${MAX_LINES} lines at most`);
