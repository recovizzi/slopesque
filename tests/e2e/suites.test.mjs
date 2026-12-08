// The suites' list and the count of their checks (suites.mjs), read by all.mjs and visual record.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { it } from 'node:test';
import { SUITES, tally } from './suites.mjs';

it('lists every suite file of the folder, once', () => {
  const files = fs
    .readdirSync(import.meta.dirname)
    .filter(f => fs.existsSync(path.join(import.meta.dirname, f.replace(/\.mjs$/, ''))) && f.endsWith('.mjs'));
  // a suite is a file next to the folder of its steps (holdem.mjs shares cards/)
  for (const s of SUITES) assert.ok(fs.existsSync(path.join(import.meta.dirname, `${s}.mjs`)), s);
  for (const f of files) assert.ok(SUITES.includes(f.replace(/\.mjs$/, '')), `${f}: a suite missing from SUITES`);
  assert.equal(new Set(SUITES).size, SUITES.length);
});

it('counts the checks a suite printed: the lines starting with ✓ or ✗', () => {
  const text = '✓ premier\n✗ second\n  ✓ indented: not a check\nrien ✓\n✓ troisième\n';
  assert.deepEqual(tally(text), { passed: 2, failed: 1 });
  assert.deepEqual(tally(''), { passed: 0, failed: 0 });
});
