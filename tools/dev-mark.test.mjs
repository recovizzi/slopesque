// @ts-check
// `pnpm test:tools`: the mark of a running `pnpm dev`, read by `pnpm build`'s guard.
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { guard } from './build-guard.mjs';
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

describe('build guard', () => {
  it('refuses the build, with the pid, while a dev runs', () => {
    const message = guard(mark(String(process.pid)));
    assert.ok(message?.includes(`pid ${process.pid}`), String(message));
    assert.match(String(message), /pnpm dev/);
  });
  it('lets the build go on without a dev, or with a mark left by a dead one', () => {
    assert.equal(guard(mark('2147483646')), null);
    assert.equal(guard(join(tmpdir(), 'no-such-dev.pid')), null);
  });
});
