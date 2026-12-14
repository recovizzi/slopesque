// A Vite dev server on the benches' pages (vite.config.mjs), started through apps/web (where Vite is installed) on the
// port the bench owns; `stop()` ends it. The page's URL: `${url}/<page>.html`.
import { execFileSync, spawn } from 'node:child_process';

const CONFIG = new URL('./vite.config.mjs', import.meta.url).pathname;
const ROOT = new URL('../../../..', import.meta.url).pathname;

export async function serveLab(port = 24200) {
  // the packages the app imports, built (as the kit build does)
  execFileSync('pnpm', ['--filter', '@slopesque/web^...', 'build'], {
    cwd: ROOT,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  const child = spawn(
    'pnpm',
    ['--filter', '@slopesque/web', 'exec', 'vite', '--config', CONFIG, '--port', String(port)],
    {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  );
  const url = `http://localhost:${port}`;
  for (let i = 0; i < 150; i++) {
    try {
      if ((await fetch(`${url}/raster.html`)).ok) return { url, stop: () => child.kill() };
    } catch {
      /* not yet */
    }
    await new Promise(r => setTimeout(r, 200));
  }
  child.kill();
  throw new Error('the lab server did not start');
}
