// The rasterization bench (book M0, task 0.3): a Texte riche document (the app's DocView: styles, a list, a quote, an
// inline picture, a non-default font) made an image ≈ 2600 px wide by three means — snapDOM, modern-screenshot, an
// in-house DOM → SVG foreignObject serializer (lab/inhouse.js) — in Chromium and Firefox. Measured: the time of a render
// (the first, then the median of the following), whether the canvas stays clean (`toBlob` works), and the fidelity
// against a screenshot of the same DOM at the same density (pixelmatch: the share of pixels that differ).
// Usage: node bench/book-raster.mjs [--browser chromium|firefox] [--runs 5] [--out <dir for the images>]
import fs from 'node:fs';
import path from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { arg, browsersAsked, stats } from './book-common.mjs';
import { serveLab } from './lab/serve.mjs';

const RUNS = Number(arg('runs', 5));
const OUT = arg('out', null);
const WIDTH = 2600;
const SHEET = 650;

const lab = await serveLab(Number(arg('port', 24200)));
const report = {};
try {
  for (const [name, type] of browsersAsked()) {
    const browser = await type.launch();
    const url = `${lab.url}/raster.html`;
    const ref = await browser.newPage({ viewport: { width: 700, height: 900 }, deviceScaleFactor: WIDTH / SHEET });
    await ref.goto(url);
    await ref.evaluate(() => window.rasterReady);
    await ref.waitForSelector('#sheet img');
    await ref.waitForTimeout(500);
    const shot = PNG.sync.read(await ref.locator('#sheet').screenshot());
    if (OUT) fs.writeFileSync(path.join(OUT, `raster-${name}-reference.png`), PNG.sync.write(shot));

    const page = await browser.newPage({ viewport: { width: 700, height: 900 } });
    page.on('pageerror', e => console.error('pageerror:', e.message));
    await page.goto(url);
    await page.evaluate(() => window.rasterReady);
    await page.waitForSelector('#sheet img');
    await page.waitForTimeout(500);
    report[name] = { reference: { w: shot.width, h: shot.height } };
    for (const lib of ['snapdom', 'modern', 'inhouse']) {
      const r = { ms: [] };
      let png = null;
      try {
        for (let i = 0; i <= RUNS; i++) {
          const res = await page.evaluate(async lib => {
            const t0 = performance.now();
            const { canvas, blob } = await window.raster[lib](2600 / 650);
            const ms = performance.now() - t0;
            let clean = true;
            try {
              canvas.getContext('2d').getImageData(0, 0, 1, 1);
            } catch {
              clean = false;
            }
            const b64 = blob
              ? await new Promise(done => {
                  const reader = new FileReader();
                  reader.onload = () => done(String(reader.result).split(',')[1]);
                  reader.readAsDataURL(blob);
                })
              : null;
            return {
              ms,
              w: canvas.width,
              h: canvas.height,
              clean,
              blob: !!blob,
              b64,
            };
          }, lib);
          if (i === 0) r.first = Math.round(res.ms);
          else r.ms.push(res.ms);
          r.w = res.w;
          r.h = res.h;
          r.clean = res.clean && res.blob;
          if (res.b64) png = PNG.sync.read(Buffer.from(res.b64, 'base64'));
        }
        r.ms = stats(r.ms);
        if (png) {
          const w = Math.min(png.width, shot.width);
          const h = Math.min(png.height, shot.height);
          const crop = p => {
            const o = new PNG({ width: w, height: h });
            PNG.bitblt(p, o, 0, 0, w, h, 0, 0);
            return o;
          };
          const a = crop(png);
          const b = crop(shot);
          const diff = new PNG({ width: w, height: h });
          const n = pixelmatch(a.data, b.data, diff.data, w, h, { threshold: 0.1 });
          r.diffPct = Math.round((n / (w * h)) * 1000) / 10;
          r.sizeMatches = png.width === shot.width && png.height === shot.height;
          if (OUT) {
            fs.writeFileSync(path.join(OUT, `raster-${name}-${lib}.png`), PNG.sync.write(png));
            fs.writeFileSync(path.join(OUT, `raster-${name}-${lib}-diff.png`), PNG.sync.write(diff));
          }
        }
      } catch (e) {
        r.error = String(e.message).split('\n')[0];
      }
      report[name][lib] = r;
    }
    await browser.close();
  }
} finally {
  lab.stop();
}
console.log(JSON.stringify(report, null, 2));
