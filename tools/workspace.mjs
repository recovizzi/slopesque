// @ts-check
// The packages of the workspace, as pnpm-workspace.yaml lists them (`dir/*` patterns): the release bumps every one.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** The package.json files of every workspace package, in path order. @param {string} root */
export function workspaceManifests(root) {
  const yaml = readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8');
  const block = /^packages:\n((?:[ \t]+- .*\n)+)/m.exec(yaml)?.[1] ?? '';
  const dirs = [...block.matchAll(/^\s+- ['"]?([\w.-]+)\/\*['"]?\s*$/gm)].map(m => m[1]);
  if (dirs.length === 0) throw new Error('pnpm-workspace.yaml: no `dir/*` pattern under packages');
  return dirs
    .flatMap(dir =>
      readdirSync(join(root, dir), { withFileTypes: true })
        .filter(e => e.isDirectory())
        .map(e => join(root, dir, e.name, 'package.json')),
    )
    .filter(f => existsSync(f))
    .sort();
}
