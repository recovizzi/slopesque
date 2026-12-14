// The WebGL bench (book M0, task 0.5): a minimal three.js scene (a sheet curled by a vertex shader, four 2048 px
// textures, a bloom-like blur pass; webgl/scene.js) drawn 5 s — in a page and inside an iframe of another origin (as
// the panel is framed by the site) —, then its context lost and restored (`WEBGL_lose_context`), in Chromium and
// Firefox. Measured: frames per second, frame times, the browser's resident memory, the loss and the restore, and the
// GL backend (headless: software). The pages are served from the disk at two origins by the browser's routes.
// Usage: node bench/book-webgl.mjs [--browser chromium|firefox] [--ms 5000] [--bloom 0|1]
import fs from 'node:fs';
import path from 'node:path';
import { arg, browsersAsked, launchProfiled } from './book-common.mjs';

const DIR = path.join(import.meta.dirname, 'webgl');
const THREE = path.join(import.meta.dirname, '../node_modules/three/build');
const MS = Number(arg('ms', 5000));
const BLOOM = arg('bloom', '1');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript' };
const PARENT = 'http://parent.test';
const CHILD = 'http://child.test';

/** Serves the scene (and three.js at /three/) at both origins; anything else is refused. */
async function serve(context) {
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    const file = url.pathname.startsWith('/three/')
      ? path.join(THREE, url.pathname.slice(7))
      : path.join(DIR, url.pathname === '/' ? 'host.html' : url.pathname);
    if (!/^http:\/\/(parent|child)\.test$/.test(url.origin) || !fs.existsSync(file)) return route.abort();
    return route.fulfill({
      body: fs.readFileSync(file),
      contentType: TYPES[path.extname(file)] ?? 'application/octet-stream',
      headers: { 'access-control-allow-origin': '*' },
    });
  });
}

const ARGS = {
  chromium: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  firefox: [],
};

const report = {};
for (const [name, type] of browsersAsked()) {
  report[name] = {};
  for (const mode of ['page', 'iframe']) {
    const b = await launchProfiled(type, { viewport: { width: 780, height: 560 }, args: ARGS[name] });
    const page = b.context.pages()[0] ?? (await b.context.newPage());
    page.on('pageerror', e => console.error(`${name} ${mode} pageerror:`, e.message));
    await serve(b.context);
    const scene = `${CHILD}/scene.html?ms=${MS}&bloom=${BLOOM}`;
    await page.goto(mode === 'page' ? scene : `${PARENT}/host.html?child=${encodeURIComponent(scene)}`);
    const rssIdle = b.rss();
    await page.waitForFunction(() => window.__result, null, { timeout: MS * 4 + 60000 });
    const result = await page.evaluate(() => window.__result);
    report[name][mode] = { ...result, rssMB: b.rss(), rssIdleMB: rssIdle };
    await b.close();
  }
}
console.log(JSON.stringify(report, null, 2));
