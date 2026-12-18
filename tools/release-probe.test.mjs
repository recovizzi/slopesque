// @ts-check
// `pnpm test:tools`: the probe of a release build, on folders made here.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { RELEASE_MARKERS, releaseLeaks } from './release-probe.mjs';

const root = mkdtempSync(join(tmpdir(), 'release-probe-'));
after(() => rmSync(root, { recursive: true, force: true }));

/** A built extension folder with these asset files. @param {Record<string, string>} files */
function build(files) {
  const dir = mkdtempSync(join(root, 'ext-'));
  mkdirSync(join(dir, 'app', 'assets'), { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, 'app', 'assets', name), text);
  return dir;
}

describe('releaseLeaks', () => {
  it('passes a clean build', () => assert.deepEqual(releaseLeaks(build({ 'a.js': 'const x = 1;' })), []));
  for (const { marker } of RELEASE_MARKERS)
    it(`catches ${marker}`, () => {
      const dir = build({ 'ok.js': 'x', 'bad.js': `y(\`${marker}\`)` });
      assert.deepEqual(releaseLeaks(dir), [{ file: join(dir, 'app', 'assets', 'bad.js'), marker }]);
    });
  it('ignores what is not a script', () =>
    assert.deepEqual(releaseLeaks(build({ 'a.css': 'tweakpane', 'a.json': 'slp-book-test' })), []));
  it('fails on a folder without app/assets', () => assert.throws(() => releaseLeaks(root + '/missing'), /app\/assets/));
});

describe('the command', () => {
  const probe = (/** @type {string[]} */ ...dirs) =>
    spawnSync('node', [join(import.meta.dirname, 'release-probe.mjs'), ...dirs], { encoding: 'utf8' });
  it('prints one line and exits 0 on clean builds', () => {
    const r = probe(build({ 'a.js': '1' }), build({ 'b.js': '2' }));
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /^✓ /);
  });
  it('names each leak and exits 1', () => {
    const r = probe(build({ 'a.js': 'tweakpane' }), root + '/missing');
    assert.equal(r.status, 1);
    assert.match(r.stderr, /tweakpane/);
    assert.match(r.stderr, /missing/);
  });
});
