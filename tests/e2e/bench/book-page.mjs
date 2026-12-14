// The page-still bench (book M0, task 0.4): the drawing editor's still of a busy page — 2622 px square (300 dpi on
// 222 mm) and 2048 px — encoded as WebP (quality 0.90), then ten pages in a row (does the memory climb?), in Chromium
// and Firefox, on the kit build of the web app (the drawing lab, `?draw-lab`: React in production, as in the extension).
// Measured: the time of a still (first, then the median), its size, and the browser's resident memory (the whole
// process tree: Chromium's renderer and GPU processes, Firefox's content processes) before and after each page.
// Usage: node bench/book-page.mjs [--no-build] [--browser chromium|firefox] [--pages 10]
import { arg, browsersAsked, launchProfiled, stats } from './book-common.mjs';
import { buildKit, KIT_DIST, serveDist } from '../visual/kit-build.mjs';
import { busyPage } from './book-page-doc.mjs';

const ORIGIN = 'http://bench.test';
const PAGES = Number(arg('pages', 10));
const SIDE = 2622;

if (!process.argv.includes('--no-build')) buildKit();

/** In the page: a still of the open document (`side`: its longest side), its time and size. */
const still = async side => {
  const t0 = performance.now();
  const blob = await window.drawLab.handle().still({ maxSide: side, type: 'image/webp', quality: 0.9 });
  const ms = performance.now() - t0;
  const bmp = await createImageBitmap(blob);
  return { ms, bytes: blob.size, w: bmp.width, h: bmp.height };
};

const report = {};
for (const [name, type] of browsersAsked()) {
  const b = await launchProfiled(type, { viewport: { width: 1000, height: 760 } });
  const page = b.context.pages()[0] ?? (await b.context.newPage());
  page.on('pageerror', e => console.error('pageerror:', e.message));
  await serveDist(page, KIT_DIST, ORIGIN);
  await page.goto(`${ORIGIN}/index.html?draw-lab&theme=dark`);
  await page.waitForFunction(() => window.drawLab);
  const r = (report[name] = { side: SIDE });
  r.rssStart = b.rss();
  for (const side of [SIDE, 2048]) {
    const runs = [];
    let info = null;
    for (let p = 0; p < PAGES; p++) {
      const doc = busyPage({ side: SIDE, seed: p });
      await page.evaluate(d => window.drawLab.open(d), doc);
      await page.waitForTimeout(800);
      const before = b.rss();
      const res = await page.evaluate(still, side);
      info = { w: res.w, h: res.h };
      runs.push({ ...res, rssBefore: before, rssAfter: b.rss() });
    }
    r[`side${side}`] = {
      ...info,
      ms: stats(runs.map(x => x.ms)),
      first: Math.round(runs[0].ms),
      kb: stats(runs.map(x => x.bytes / 1024)),
      rssMB: runs.map(x => x.rssAfter),
      rssGrowthMB: runs.at(-1).rssAfter - runs[0].rssAfter,
    };
  }
  await b.close();
}
console.log(JSON.stringify(report, null, 2));
