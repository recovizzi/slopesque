// @ts-check
// The GitHub workflows (.github/workflows/*.yml): every job has its time limit (a hung job would hold a runner for
// six hours); the CI of pull requests and pushes runs the book's short pass, never its whole suite, which runs on
// demand only; EPUBCheck runs in its own job, skipped by `pnpm check`.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';

const DIR = join(import.meta.dirname, '../.github/workflows');
/** @param {string} name */
const read = name => readFileSync(join(DIR, name), 'utf8');

/** A workflow's jobs, by name: the lines of each (two spaces in under `jobs:`). @param {string} text */
function jobs(text) {
  const lines = text.split('\n');
  const start = lines.indexOf('jobs:');
  assert.ok(start >= 0, 'a jobs: block');
  /** @type {Record<string, string[]>} */
  const out = {};
  let job = '';
  for (const line of lines.slice(start + 1)) {
    const m = /^ {2}([\w-]+):\s*$/.exec(line);
    if (m) out[(job = m[1])] = [];
    else if (job) out[job].push(line);
  }
  return out;
}

it('gives every job of every workflow its time limit', () => {
  const files = readdirSync(DIR).filter(f => f.endsWith('.yml'));
  assert.ok(files.length >= 3);
  for (const f of files)
    for (const [name, lines] of Object.entries(jobs(read(f))))
      assert.ok(
        lines.some(l => /^ {4}timeout-minutes: \d+$/.test(l)),
        `${f}: the job « ${name} » has no timeout-minutes`,
      );
});

it('runs the book short pass on pull requests and pushes, its whole suite on demand only', () => {
  const ci = read('ci.yml');
  assert.match(ci, /^ {2}pull_request:/m);
  assert.match(ci, /all\.mjs --set smoke/);
  assert.doesNotMatch(ci, /all\.mjs(?! --set smoke)/);
  const book = read('e2e-book.yml');
  assert.match(book, /^on:\n {2}workflow_dispatch:\n\n/m);
  assert.match(book, /all\.mjs --suites book\n/);
  assert.match(book, /playwright install --with-deps chromium firefox/);
});

it('validates the EPUBs in a job of their own, which pnpm check leaves to it', () => {
  const ci = jobs(read('ci.yml'));
  assert.ok(ci.epubcheck.some(l => l.includes('epubcheck.test.ts')));
  assert.ok(ci.epubcheck.some(l => l.includes('EPUBCHECK: run')));
  const check = ci.check.join('\n');
  assert.match(check, /- run: pnpm check\n {8}env: \{ EPUBCHECK: skip \}/);
  assert.match(check, /s\.books!=='ok'/);
});
