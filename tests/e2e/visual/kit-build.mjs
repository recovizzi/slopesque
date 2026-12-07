// The web app built in its kit mode (`vite build --mode kit`) and served to a test browser from the disk, no network:
// shared by the kit screenshots (kit.mjs) and the Dessin's bench (bench/motion.mjs).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

/** Where the kit build goes (git-ignored). */
export const KIT_DIST = path.join(ROOT, 'tests/e2e/.cache/kit');

/** The packages the app imports built, then the app itself in kit mode, into `dist`. */
export function buildKit(dist = KIT_DIST) {
  const run = (...a) => execFileSync('pnpm', a, { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
  run('--filter', '@slopesque/web^...', 'build');
  run('--filter', '@slopesque/web', 'exec', 'vite', 'build', '--mode', 'kit', '--outDir', dist, '--emptyOutDir');
}

/** `target` (a browser context or page) serves the files of `dist` at `origin`; every other request is refused. */
export async function serveDist(target, dist, origin) {
  await target.route('**/*', r => {
    const url = new URL(r.request().url());
    if (url.origin !== origin) return r.abort();
    const file = path.join(dist, url.pathname === '/' ? 'index.html' : url.pathname);
    if (!file.startsWith(dist) || !fs.existsSync(file)) return r.fulfill({ status: 404 });
    return r.fulfill({
      body: fs.readFileSync(file),
      contentType: TYPES[path.extname(file)] ?? 'application/octet-stream',
    });
  });
}
