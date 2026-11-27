// The built CSS of the web app, from what the visual tool is given: a folder (a web build `apps/web/dist`, the
// extension's `apps/extension/dist/extension/app`, any folder with an `assets/` of .css files, or a recorded run with
// its `style.css`), or a git ref (a commit, a branch, a tag), built once in a temporary worktree and cached in
// tests/e2e/.cache/visual/css/<commit>.css.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '../../..');
const CACHE = path.join(ROOT, 'tests/e2e/.cache/visual/css');
const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8' }).trim();

/** The CSS files of a build folder, in their name's order (one file today: Vite bundles every sheet). */
function cssFiles(dir) {
  for (const d of [dir, path.join(dir, 'assets')]) {
    if (!fs.existsSync(d)) continue;
    const css = fs
      .readdirSync(d)
      .filter(f => f.endsWith('.css'))
      .sort();
    if (css.length) return css.map(f => path.join(d, f));
  }
  return [];
}

/** Builds the web app at `commit` in a temporary worktree (its own install: the lockfile of that commit). */
function buildRef(commit) {
  const wt = fs.mkdtempSync(path.join(os.tmpdir(), 'slp-visual-'));
  console.log(`building the web app at ${commit.slice(0, 10)} (a temporary worktree)…`);
  git('worktree', 'add', '--detach', wt, commit);
  try {
    const run = (...a) => execFileSync('pnpm', a, { cwd: wt, stdio: ['ignore', 'ignore', 'inherit'] });
    run('install', '--frozen-lockfile', '--prefer-offline');
    run('--filter', '@slopesque/web...', 'build');
    const files = cssFiles(path.join(wt, 'apps/web/dist'));
    if (!files.length) throw new Error(`no CSS in the build of ${commit}`);
    return files.map(f => fs.readFileSync(f, 'utf8')).join('\n');
  } finally {
    git('worktree', 'remove', '--force', wt);
  }
}

/** The CSS of `source` (a folder or a git ref), and what it was. */
export function cssOf(source) {
  if (fs.existsSync(source) && fs.statSync(source).isDirectory()) {
    const style = path.join(source, 'style.css');
    if (fs.existsSync(style)) return { css: fs.readFileSync(style, 'utf8'), what: style };
    const files = cssFiles(source);
    if (!files.length) throw new Error(`${source}: no style.css, no .css in it or in its assets/`);
    return { css: files.map(f => fs.readFileSync(f, 'utf8')).join('\n'), what: files.join(', ') };
  }
  let commit;
  try {
    commit = git('rev-parse', '--verify', `${source}^{commit}`);
  } catch {
    throw new Error(`${source}: neither a folder nor a git ref`);
  }
  const cached = path.join(CACHE, `${commit}.css`);
  if (!fs.existsSync(cached)) {
    const css = buildRef(commit);
    fs.mkdirSync(CACHE, { recursive: true });
    fs.writeFileSync(cached, css);
  }
  return { css: fs.readFileSync(cached, 'utf8'), what: `${source} (${commit.slice(0, 10)})` };
}

/** The CSS the extension's last build carries (what an e2e run loads): apps/extension/dist/extension/app. */
export const extensionCss = () => cssOf(path.join(ROOT, 'apps/extension/dist/extension/app'));
