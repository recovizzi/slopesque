// @ts-check
// `pnpm test:tools`: a patched dependency stays patched. pnpm fails an install whose patch no longer applies (the
// version bumped: no `allowUnusedPatches`), and this checks the installed file itself holds every line the patch adds.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const ROOT = join(import.meta.dirname, '..');
const workspace = readFileSync(join(ROOT, 'pnpm-workspace.yaml'), 'utf8');
const patched = [...workspace.matchAll(/^ {2}(\S+)@([\d.]+): (\S+)$/gm)].map(([, name, version, patch]) => ({
  name,
  version,
  patch,
}));

/** The installed copy of a package, from the first workspace package that depends on it. */
/** @param {string} name */
function installed(name) {
  for (const group of ['apps', 'packages']) {
    for (const dir of readdirSync(join(ROOT, group))) {
      const root = join(ROOT, group, dir, 'node_modules', name);
      if (existsSync(root)) return root;
    }
  }
  return null;
}

describe('patched dependencies', () => {
  it('lists at least the emoji picker', () => {
    assert.ok(patched.some(p => p.name === 'emoji-picker-element'));
  });
  for (const { name, version, patch } of patched) {
    it(`${name}@${version}: the installed files hold the patch`, () => {
      const root = installed(name);
      assert.ok(root, `${name} is not installed`);
      assert.equal(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version, version);
      let file = null;
      for (const line of readFileSync(join(ROOT, patch), 'utf8').split('\n')) {
        const head = /^\+\+\+ b\/(.+)$/.exec(line);
        if (head) file = readFileSync(join(root, head[1]), 'utf8');
        else if (file !== null && line.startsWith('+') && line.trim() !== '+')
          assert.ok(file.includes(line.slice(1)), `missing from the installed file: ${line.slice(1)}`);
      }
      assert.ok(file !== null, 'the patch changes no file');
    });
  }
});
