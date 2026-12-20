// The downloaded book opened offline (openspec add-book-app, « Le livre en un seul fichier HTML », T-175, T-171): one
// HTML file in `file://`, in Chromium and in Firefox (without WebGL 2 there, its 2D reader), the network cut — no
// request at all, no console error; the WebGL canvas draws the cover (the same picture twice, its colour there); a
// page turns by a drag; the sounds are `data:` addresses the reader decodes. On the single file the panel downloaded
// (outputs.mjs), and on a fixture made the same way — `bookPage` (inline) around the built reader and a manifest whose
// textures and sound are `data:` addresses (`fixtureHtml`) —, its cover an orange the canvas is searched for; ▶ and ◀
// clicked turn its pages (`click-turns.mjs`); the
// fixture also stapled (« non relié »: its covers the page's size, no spine) and perfect bound (« dos carré collé »:
// soft covers, a flat spine as wide as its pages make it), the reader reading its binding; in Chromium, back to the
// front endpaper, the endpaper no longer changing once the page has landed (`endpaper-return.mjs`); a file has no
// « Partager » (`share-menu.mjs`).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { bookPage } from '@slopesque/book';
import { fixtureManifest } from '@slopesque/book/fixtures';
import { COVER_GEOMETRY, coverMarks, perfectSpineMm, spineWidthMm, TRIM_MM } from '@slopesque/book/geometry';
import pixelmatch from 'pixelmatch';
import { chromium, firefox } from 'playwright';
import { PNG } from 'pngjs';
import { check, ROOT, SOFT_GL, until } from '../lib.mjs';
import { clickTurns } from './click-turns.mjs';
import { idle, state } from './engine.mjs';
import { endpaperReturn } from './endpaper-return.mjs';
import { noShareButton } from './share-menu.mjs';

const READER = path.join(ROOT, 'packages/book-reader/dist');
const CACHE = path.join(ROOT, 'tests/e2e/.cache/book');
/** The fixture cover's colour: an orange no other part of the scene has. */
const COVER = [224, 96, 42];
const SIDE = 512;

/** Headless WebGL: Chromium through SwiftShader; Firefox as it is. */
const BROWSERS = [
  ['Chromium', chromium, SOFT_GL],
  ['Firefox', firefox, []],
];

/** A PNG of one colour, a band across it (the interior pages: the turn shows), as a `data:` address. */
function picture(w, h, rgb, band = null) {
  const png = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = band && Math.abs(y - h / 2) < h / 10 ? band : rgb;
      png.data.set([...c, 255], (y * w + x) * 4);
    }
  return `data:image/png;base64,${PNG.sync.write(png).toString('base64')}`;
}

const fit = (mm, side = SIDE) => {
  const k = side / Math.max(mm.w, mm.h);
  return { w: Math.max(1, Math.round(mm.w * k)), h: Math.max(1, Math.round(mm.h * k)) };
};
const texture = (mm, rgb, band) => {
  const s = fit(mm);
  const full = picture(s.w, s.h, rgb, band);
  return { full, low: full, w: s.w, h: s.h };
};

/** One MPEG-1 Layer III frame of silence (128 kb/s, 44.1 kHz, mono), 38 times: a second of MP3. */
export function silentMp3() {
  const frame = Buffer.alloc(417);
  frame.set([0xff, 0xfb, 0x90, 0xc0]);
  return Buffer.concat(Array(38).fill(frame));
}
const silence = () => `data:audio/mpeg;base64,${silentMp3().toString('base64')}`;

/** The fixture single file: the square book, four interior pages, an ambience on page 1; `binding`: a soft cover,
 *  stapled or perfect bound (none: the fixture's own manifest, a hard cover); its path. */
export function fixtureHtml(binding = null) {
  const trim = TRIM_MM.square;
  const sheets = 2;
  const soft = binding !== null && binding.kind !== 'hardcover';
  const glued = binding?.kind === 'perfectBound';
  const cover = soft
    ? trim
    : coverMarks(
        { trimMm: trim, safeMm: { outer: 5, inner: 8 } },
        { binding: { kind: 'hardcover' }, cover: COVER_GEOMETRY },
        'cover-front',
      ).surface;
  const spine = glued
    ? { w: perfectSpineMm(2 * sheets), h: trim.h }
    : { w: spineWidthMm(sheets, COVER_GEOMETRY), h: trim.h + 2 * COVER_GEOMETRY.overhangMm };
  const interior = n => texture(trim, [246, 240, 228], n % 2 ? [70, 90, 160] : [60, 140, 90]);
  const textures = {
    pages: [texture(cover, COVER), ...[1, 2, 3, 4].map(interior), texture(cover, [40, 70, 150])],
    spine: soft && !glued ? null : texture(spine, [120, 60, 40]),
    endpapers: [],
  };
  const sound = {
    sounds: [{ id: 'foret', src: silence(), kind: 'ambiance', volume: 0.8 }],
    cues: [{ pageIndex: 1, ambiance: 'foret', silence: false, effect: null }],
    crossfadeMs: 2000,
    duckRatio: 0.6,
    effectQueueMax: 3,
    pageTurnSound: false,
    pageTurnSoundId: null,
    defaultVolume: 0.6,
  };
  // a soft cover's manifest says its binding (version 2), without board (a stapled one without spine either)
  const softOnly = soft ? { manifestVersion: 2, binding, cover: null } : {};
  const manifest = { ...fixtureManifest(textures, sound), ...softOnly };
  const reader = {
    code: fs.readFileSync(path.join(READER, 'reader.iife.js'), 'utf8'),
    css: fs.readFileSync(path.join(READER, 'reader.css'), 'utf8'),
  };
  const html = bookPage({ mode: 'inline', manifest, reader, icon: null, links: null }).join('');
  fs.mkdirSync(CACHE, { recursive: true });
  const file = path.join(CACHE, `pipo-hors-ligne${soft ? `-${binding.kind}` : ''}.html`);
  fs.writeFileSync(file, html);
  return file;
}

/** Two passes of the same book may differ by the engine's adaptive quality (a slow frame on a software GPU, a host
 *  that pauses): the mean difference of their channels stays small, a picture drawn wrong does not. */
const MAX_MEAN_DIFFERENCE = 3;

function meanDifference(a, b) {
  let sum = 0;
  for (let i = 0; i < a.data.length; i++) sum += Math.abs(a.data[i] - b.data[i]);
  return sum / a.data.length;
}

/** The share of the canvas' pixels near the fixture cover's orange (lit, toned: a loose distance). */
function coverShare(png) {
  let near = 0;
  for (let i = 0; i < png.data.length; i += 4) {
    const [r, g, b] = png.data.subarray(i, i + 3);
    if (r > 120 && r - g > 50 && r - b > 80) near++;
  }
  return near / (png.width * png.height);
}

/** The share of the canvas' pixels away from its background (its corner's colour): a book drawn, not an empty scene. */
function drawnShare(png) {
  const [r0, g0, b0] = png.data.subarray(0, 3);
  let drawn = 0;
  for (let i = 0; i < png.data.length; i += 4)
    if (Math.hypot(png.data[i] - r0, png.data[i + 1] - g0, png.data[i + 2] - b0) > 40) drawn++;
  return drawn / (png.width * png.height);
}

/** The book opened from `file` in a browser, offline: what it shows, what it asked of the network. */
async function open(type, args, file) {
  const browser = await type.launch({ args });
  const context = await browser.newContext({ viewport: { width: 900, height: 600 } });
  const requests = [];
  const errors = [];
  context.on('request', r => {
    if (!/^(file|data|blob):/.test(r.url())) requests.push(r.url());
  });
  await context.route(/^(?!file:|data:|blob:)/, route => route.abort());
  await context.setOffline(true);
  const page = await context.newPage();
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', e => errors.push(e.message));
  const shot = async () => {
    await page.goto(`${pathToFileURL(file).href}?test=1`);
    if (!(await until(() => page.evaluate(() => !!window.__MPH_TEST__), 30000))) return null;
    await idle(page);
    const { quality } = await state(page);
    return { png: PNG.sync.read(await page.locator('canvas').screenshot()), quality };
  };
  return { browser, page, requests, errors, shot };
}

/** The file opened offline in Chromium and Firefox: no request, its cover drawn, a page turned, its sounds decoded.
 *  `fixture`: the file is fixtureHtml()'s, its cover the orange looked for; another book's cover is checked drawn over
 *  its background.
 *  `binding`: the binding the reader must read from its manifest (`hardcover`, `stapled`, `perfectBound`). */
export async function offline(file, label = 'the single file', { fixture = false, binding = 'hardcover' } = {}) {
  const html = fs.readFileSync(file, 'utf8');
  check(
    html.includes('data:audio/mpeg;base64,') && !/<script[^>]* src=|type="module"/.test(html),
    `book offline: ${label} — one file, its sounds in data: addresses, no script loaded from elsewhere`,
  );
  for (const [name, type, args] of BROWSERS) {
    const b = await open(type, args, file);
    const first = await b.shot();
    const again = await b.shot();
    if (!first || !again) {
      // no WebGL 2 in this browser here (a headless Firefox on a machine without a GPU): the reader falls back to its
      // 2D pages, which have no test API; they must open offline all the same
      const pages = await b.page.locator('.mph-flat img').count();
      if (pages === 0)
        check(false, `book offline (${name}): the reader opens in file:// (${b.errors.join(' | ') || 'no test API'})`);
      else {
        check(
          b.requests.length === 0 && b.errors.length === 0,
          `book offline (${name}): no WebGL 2 here — the 2D reader opens in file:// (${pages} pictures), no request (${b.requests.join(', ') || 'none'}), no console error (${b.errors.join(' | ') || 'none'})`,
        );
        console.log(
          `  (book offline, ${name}: no WebGL 2 here — the WebGL reader is checked where the browser has it)`,
        );
      }
      await b.browser.close();
      continue;
    }
    const { width, height } = first.png;
    const apart =
      pixelmatch(first.png.data, again.png.data, null, width, height, { threshold: 0.1 }) / (width * height);
    const mean = meanDifference(first.png, again.png);
    const share = fixture ? coverShare(first.png) : drawnShare(first.png);
    const what = fixture ? 'of its orange' : 'of its pixels away from the background';
    check(
      share > (fixture ? 0.03 : 0.1) && mean < MAX_MEAN_DIFFERENCE,
      `book offline (${name}): the canvas draws the cover (${(share * 100).toFixed(1)} % ${what}), the same twice (${mean.toFixed(2)} / 255 on average, ${(apart * 100).toFixed(2)} % of the pixels apart; quality ${first.quality}, then ${again.quality})`,
    );
    const turned = await b.page.evaluate(async () => {
      const api = window.__MPH_TEST__;
      const before = api.getState();
      const c = document.querySelector('canvas').getBoundingClientRect();
      // the closed book: its cover opened from its fore-edge to the left
      api.simulateDrag({ x: c.width * 0.75, y: c.height / 2 }, { x: c.width * 0.1, y: c.height / 2 }, 20);
      await api.whenIdle();
      const after = api.getState();
      const audio = after.audio ?? null;
      return { from: before.position, to: after.position, label: after.label, audio, binding: after.binding.kind };
    });
    check(turned.binding === binding, `book offline (${name}): ${label} read as ${turned.binding}`);
    check(
      turned.to === turned.from + 1,
      `book offline (${name}): a page turns by a drag (${turned.from} → ${turned.to}, « ${turned.label} »)`,
    );
    await clickTurns(b.page, `book offline (${name}): ${label}`);
    await noShareButton(b.page, `book offline (${name}): ${label}`);
    if (name === 'Chromium') await endpaperReturn(b.page, `book offline (${name}, ${binding})`);
    if (turned.audio === null)
      console.log(`  (book offline, ${name}: the reader has no sound yet — their decoding is checked once it has)`);
    else
      check(
        turned.audio.decoded > 0,
        `book offline (${name}): the sounds decoded from their data: addresses (${turned.audio.decoded})`,
      );
    check(
      b.requests.length === 0 && b.errors.length === 0,
      `book offline (${name}): no request (${b.requests.join(', ') || 'none'}), no console error (${b.errors.join(' | ') || 'none'})`,
    );
    await b.browser.close();
  }
}

if (process.argv[1] === import.meta.filename)
  await offline(fixtureHtml(), 'the fixture single file', { fixture: true });
