// @ts-check
// `pnpm test:tools`: the mark of a running `pnpm dev`, read by `pnpm build`'s guard.
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { runningDev } from './dev-mark.mjs';

const mark = (/** @type {string} */ text) => {
  const file = join(mkdtempSync(join(tmpdir(), 'dev-mark-')), 'dev.pid');
  writeFileSync(file, text);
  return file;
};

describe('runningDev', () => {
  it('gives the pid of a dev that runs', () => assert.equal(runningDev(mark(String(process.pid))), process.pid));
  it('ignores no mark, a broken one, and one left by a dev that no longer runs', () => {
    assert.equal(runningDev(join(tmpdir(), 'no-such-dev.pid')), null);
    assert.equal(runningDev(mark('x')), null);
    assert.equal(runningDev(mark('2147483646')), null);
  });
});
