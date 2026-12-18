// @ts-check
// `pnpm test:tools`: the release bumps every package of the workspace, none is forgotten.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, it } from 'node:test';
import { workspaceManifests } from './workspace.mjs';

const ROOT = join(import.meta.dirname, '..');

describe('workspace manifests', () => {
  const files = workspaceManifests(ROOT).map(f => relative(ROOT, f));
  it('lists the apps, the packages and the tests', () => {
    for (const dir of [
      'apps/extension',
      'apps/server',
      'apps/web',
      'packages/book',
      'packages/book-reader',
      'packages/draw',
      'packages/engines',
      'packages/shared',
      'tests/e2e',
    ])
      assert.ok(files.includes(`${dir}/package.json`), dir);
  });
  it('every one carries a version the release can rewrite', () => {
    for (const f of files) assert.match(readFileSync(join(ROOT, f), 'utf8'), /"version": "[^"]+"/, f);
  });
});
