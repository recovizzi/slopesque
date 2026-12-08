// `pnpm e2e` (after `pnpm build`): every suite, one after the other, the next one run even when one fails; each
// suite's output shown as it comes and kept in .cache/e2e/<suite>.log, then a summary: each suite's checks passed and
// failed, and the total. Exit code 1 when a suite failed (2: wrong arguments).
// Options: --suites run,polls,… (default: the eight, in order), --bail (stop at the first suite that fails).
import fs from 'node:fs';
import path from 'node:path';
import { SUITES, runSuite } from './suites.mjs';

const USAGE = `usage: node all.mjs [--suites ${SUITES.join(',')}] [--bail]`;
const args = process.argv.slice(2);
const bail = args.includes('--bail');
const at = args.indexOf('--suites');
const suites = at < 0 ? SUITES : (args[at + 1] ?? '').split(',');
const known = new Set(['--bail', '--suites', ...(at < 0 ? [] : [args[at + 1]])]);
if (suites.some(s => !SUITES.includes(s)) || args.some(a => !known.has(a))) {
  console.error(USAGE);
  process.exit(2);
}

const logs = path.join(import.meta.dirname, '.cache/e2e');
fs.rmSync(logs, { recursive: true, force: true });
fs.mkdirSync(logs, { recursive: true });

const results = [];
for (const suite of suites) {
  console.log(`\n=== ${suite}.mjs`);
  const r = await runSuite(suite, { echo: true });
  fs.writeFileSync(path.join(logs, `${suite}.log`), r.text);
  results.push({ suite, ...r });
  if (r.status && bail) break;
}

// the summary's lines are indented: never read as a check (a line starting with ✓ or ✗)
console.log('\n=== Bilan des suites');
for (const r of results) {
  const exit = r.status && !r.failed ? ` (arrêtée, code ${r.status})` : '';
  console.log(`  ${r.status ? '✗' : '✓'} ${r.suite} : ${r.passed} réussie(s), ${r.failed} en échec${exit}`);
}
for (const suite of suites.slice(results.length)) console.log(`  - ${suite} : pas lancée (--bail)`);
const failedSuites = results.filter(r => r.status).length,
  passed = results.reduce((n, r) => n + r.passed, 0),
  failed = results.reduce((n, r) => n + r.failed, 0);
console.log(
  `  Total : ${passed} vérification(s) réussie(s), ${failed} en échec ; ${failedSuites} suite(s) en échec sur ${results.length} (journaux : ${path.relative(process.cwd(), logs) || '.'})`,
);
process.exit(failedSuites ? 1 : 0);
