// Screenshots of the ?kit page (apps/web/src/app/kit/): builds the web app in its kit mode (`vite build --mode kit`,
// the only build with the page), serves the built files to a headless browser (no server, no extension), and takes
// one screenshot per section (`[data-kit]`), light and dark: tests/e2e/shots/kit/<section>-<light|dark>.png. A change
// of a component shows there without playing a game; compare two runs with compare-shots.mjs.
//   node kit.mjs [--no-build] [--width <px>]
// --no-build: reuse the last build (tests/e2e/.cache/kit/); --width: the page's width (default 820, about a frame of
// the ?kit page side by side).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(import.meta.dirname, '../..');
const DIST = path.join(ROOT, 'tests/e2e/.cache/kit'),
  OUT = path.join(ROOT, 'tests/e2e/shots/kit'),
  ORIGIN = 'http://kit.test';
const args = process.argv.slice(2);
const at = args.indexOf('--width'),
  width = at < 0 ? 820 : Number(args[at + 1]);
if (!Number.isInteger(width) || width < 320) throw new Error('usage: node kit.mjs [--no-build] [--width <px>]');

if (!args.includes('--no-build')) {
  const run = (...a) => execFileSync('pnpm', a, { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
  run('--filter', '@slopesque/web^...', 'build'); // the packages it imports (shared, engines)
  run('--filter', '@slopesque/web', 'exec', 'vite', 'build', '--mode', 'kit', '--outDir', DIST, '--emptyOutDir');
}
if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error(`${DIST} has no build: run without --no-build`);

/** The emoji font the e2e suites give their browser (lib.mjs downloads it into tests/e2e/.cache/fonts/), if there. */
function fontEnv() {
  const dir = path.join(ROOT, 'tests/e2e/.cache/fonts');
  if (process.platform !== 'linux' || !fs.existsSync(path.join(dir, 'NotoColorEmoji.ttf'))) {
    console.warn(
      'no colour emoji font in tests/e2e/.cache/fonts (an e2e suite downloads it): emoji drawn by the system',
    );
    return undefined;
  }
  const conf = path.join(dir, 'fonts.conf');
  fs.writeFileSync(
    conf,
    `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><include ignore_missing="yes">/etc/fonts/fonts.conf</include><dir>${dir}</dir><cachedir>${path.join(dir, 'cache')}</cachedir></fontconfig>`,
  );
  return { ...process.env, FONTCONFIG_FILE: conf };
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ env: fontEnv() });
let shots = 0,
  errors = 0;
const sections = new Set();
for (const theme of ['light', 'dark']) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, locale: 'fr-FR' });
  // the built files, served from the disk; nothing else is fetched (example.org's link, the page's pictures)
  await ctx.route('**/*', r => {
    const url = new URL(r.request().url());
    if (url.origin !== ORIGIN) return r.abort();
    const file = path.join(DIST, url.pathname === '/' ? 'index.html' : url.pathname);
    if (!file.startsWith(DIST) || !fs.existsSync(file)) return r.fulfill({ status: 404 });
    return r.fulfill({
      body: fs.readFileSync(file),
      contentType: TYPES[path.extname(file)] ?? 'application/octet-stream',
    });
  });
  const page = await ctx.newPage();
  page.on('pageerror', e => {
    errors++;
    console.log(`✗ ${theme}: ${e.message}`);
  });
  await page.goto(`${ORIGIN}/index.html?kit=${theme}`);
  await page.waitForSelector('[data-kit]');
  await page.evaluate(() => document.fonts.ready);
  for (const el of await page.locator('[data-kit]').all()) {
    const id = await el.getAttribute('data-kit');
    sections.add(id);
    await el.screenshot({ path: path.join(OUT, `${id}-${theme}.png`), animations: 'disabled' });
    shots++;
  }
  await ctx.close();
}
await browser.close();
console.log(`${errors ? '✗' : '✓'} ${sections.size} sections, ${shots} screenshots in ${path.relative(ROOT, OUT)}/`);
process.exit(errors || !shots ? 1 : 0);
