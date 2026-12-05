// The playback benchmark (add-draw-motion design.md § 13, tasks 8.8): in Chromium, the drawing lab (?draw-lab) of the
// web app built in its kit mode (`vite build --mode kit`: React in production, as in the extension; served from the
// disk, as kit.mjs does) — or of a Vite dev server (`--dev <url>`: React's development build, much slower) —, the
// editor on a document of 800 × 800 px, 150 frames of 100 ms, three
// evolving layers (a star that moves and grows, a score that counts, a hexagon that bends) and a live composition
// three levels deep (each its own timeline, an ink layer and an evolving ball, the next level inside).
// Measured, twice (the first pass with empty caches, the second with the compositions' pictures kept):
// - « step »: the main thread's work per frame — the frame changed (the key « . », as the playback's timer does)
//   until the canvas is drawn: the key's own work plus every animation-frame callback until nothing is left
//   (median, p95, max);
// - « play »: the real playback (Entrée) — the time between two frames shown (100 ms asked: the late ones say a
//   frame took longer than its delay);
// - the compositions' cache (pixels, pictures) after each pass;
// - the export as an animated WebP (the handle's `animation`, its long side 800 px), its time and size.
// Usage: node bench/motion.mjs [--no-build] [--dev http://localhost:24040] [--runs 1] [--frames 150] [--dpr 1]
// (--dpr: the screen's density; --no-build: the last build, tests/e2e/node_modules/.cache/bench/). Prints a JSON report.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { benchDocument } from './scenes.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const DIST = path.join(ROOT, 'tests/e2e/node_modules/.cache/bench'); // out of the lint's way
const ORIGIN = 'http://bench.test';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const DEV = arg('dev', null);
const FRAMES = Number(arg('frames', 150));
const RUNS = Number(arg('runs', 1));
const DPR = Number(arg('dpr', 1));

const stats = values => {
  const v = [...values].sort((a, b) => a - b);
  const at = q => v[Math.min(v.length - 1, Math.floor(q * v.length))];
  const r = x => Math.round(x * 10) / 10;
  return {
    n: v.length,
    median: r(at(0.5)),
    p95: r(at(0.95)),
    max: r(v.at(-1)),
    mean: r(v.reduce((a, b) => a + b, 0) / v.length),
  };
};

/** In the page: every animation-frame callback timed (the canvas draws in one). */
function instrument() {
  const raf = window.requestAnimationFrame.bind(window);
  window.__bench = { busy: 0, pending: 0 };
  window.requestAnimationFrame = cb => {
    window.__bench.pending++;
    return raf(t => {
      window.__bench.pending--;
      const t0 = performance.now();
      try {
        cb(t);
      } finally {
        window.__bench.busy += performance.now() - t0;
      }
    });
  };
}

/** In the page: `n` frames stepped with « . », each one's work (ms). */
async function stepFrames(n) {
  const root = document.querySelector('.draw-editor');
  const quiet = () =>
    new Promise(resolve => {
      const check = () => (window.__bench.pending ? requestAnimationFrame(() => setTimeout(check)) : resolve());
      setTimeout(check);
    });
  const out = [];
  for (let i = 0; i < n; i++) {
    await quiet();
    window.__bench.busy = 0;
    const t0 = performance.now();
    root.dispatchEvent(new KeyboardEvent('keydown', { key: '.', bubbles: true }));
    const sync = performance.now() - t0;
    await quiet();
    out.push(sync + window.__bench.busy);
  }
  return out;
}

/** In the page: the real playback for `n` frames, the time between two frames shown (ms). */
function play(n) {
  return new Promise(resolve => {
    const count = document.querySelector('.draw-strip-count');
    const times = [];
    let last = count.textContent;
    const seen = new MutationObserver(() => {
      if (count.textContent === last) return;
      last = count.textContent;
      times.push(performance.now());
      if (times.length > n) {
        seen.disconnect();
        document
          .querySelector('.draw-editor')
          .dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        resolve(times.slice(1).map((t, i) => t - times[i]));
      }
    });
    seen.observe(count, { childList: true, characterData: true, subtree: true });
    document.querySelector('.draw-editor').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
}

if (!DEV && !process.argv.includes('--no-build')) {
  const run = (...a) => execFileSync('pnpm', a, { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
  run('--filter', '@slopesque/web^...', 'build'); // the packages it imports
  run('--filter', '@slopesque/web', 'exec', 'vite', 'build', '--mode', 'kit', '--outDir', DIST, '--emptyOutDir');
}
const URL = DEV ?? ORIGIN;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1000, height: 760 }, deviceScaleFactor: DPR });
page.on('pageerror', e => console.error('pageerror:', e.message));
if (!DEV)
  await page.route('**/*', r => {
    const url = new globalThis.URL(r.request().url());
    if (url.origin !== ORIGIN) return r.abort();
    const file = path.join(DIST, url.pathname === '/' ? 'index.html' : url.pathname);
    if (!file.startsWith(DIST) || !fs.existsSync(file)) return r.fulfill({ status: 404 });
    const type = TYPES[path.extname(file)] ?? 'application/octet-stream';
    return r.fulfill({ body: fs.readFileSync(file), contentType: type });
  });
await page.addInitScript(instrument);
await page.goto(`${URL}/${DEV ? '' : 'index.html'}?draw-lab&theme=dark`);
await page.waitForFunction(() => window.drawLab);

const report = { react: DEV ? 'development' : 'production', dpr: DPR, frames: FRAMES, side: 800, depth: 3, runs: [] };
for (let run = 0; run < RUNS; run++) {
  await page.evaluate(d => window.drawLab.open(d), benchDocument({ frames: FRAMES }));
  await page.waitForTimeout(1500); // fonts, the first frame drawn
  await page.locator('.draw-editor').focus();
  const memory = () => page.evaluate(() => window.drawLab.kit().memory?.());
  const r = {};
  r.stepFirst = stats(await page.evaluate(stepFrames, FRAMES));
  r.memoryFirst = await memory();
  r.stepCached = stats(await page.evaluate(stepFrames, FRAMES));
  r.memoryCached = await memory();
  r.play = stats(await page.evaluate(play, FRAMES));
  const t0 = Date.now();
  const size = await page.evaluate(async () => {
    const blob = await window.drawLab.handle().animation({ as: 'webp', maxSide: 800 });
    return blob.size;
  });
  r.webp = { ms: Date.now() - t0, bytes: size };
  r.memoryAfterExport = await memory();
  report.runs.push(r);
}
console.log(JSON.stringify(report, null, 2));
await browser.close();
