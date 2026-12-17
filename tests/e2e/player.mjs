// The test browsers: Chromium with the built extension, each with its own profile (its own device storage, its own
// code), the test sites it serves, the screenshots.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { fontEnv as emojiFontEnv } from './visual/font.mjs';
import { ROOT, SERVER } from './server.mjs';
import { until } from './wait.mjs';

/** The panel's page in the extension: the frame the icon opens. */
export const PANEL_URL = 'app/index.html?embed';
export const OUT = path.join(ROOT, 'tests/e2e/shots');
const fontEnv = await emojiFontEnv(); // colour emoji in the screenshots (visual/font.mjs)

const PAGE = `<!doctype html><html lang="fr"><body style="margin:0;font:16px system-ui;background:#e9eef3">
  <div style="padding:40px;max-width:620px;color:#556"><h1>Une page quelconque</h1>${'<p>Lorem ipsum dolor sit amet. '.repeat(12)}</p></div></body></html>`;

// The Navigateur's test sites (openspec: add-browser-app), served here (no network): a site of two pages, a site that
// refuses the frame (X-Frame-Options), a page http (under the https test page: mixed content, blocked; its https
// version refuses the connection), Google's search (a stand-in)
export const SITES = { ok: 'https://site.test', refuse: 'https://refuse.test', plain: 'http://plain.test' };
const site = (title, bg, body) => `<!doctype html><html lang="fr"><head><title>${title}</title></head>
  <body style="margin:0;padding:32px;font:18px system-ui;background:${bg};color:#fff"><h1>${title}</h1>${body}</body></html>`;

// the profiles and extension copies of the browsers still open when the process leaves (a failing step): removed
// with it, not left in the temporary folder
const temp = new Set();
process.on('exit', () => {
  for (const dir of temp) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
});
const tempDir = prefix => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  temp.add(dir);
  return dir;
};

/** A browser with the extension (a copy allowed on the test page), as a new player. `tracking`: the Navigateur's
 *  optional permission (webNavigation) already given (the browser's prompt can't be clicked headless); `downloads`:
 *  Ma Petite Histoire's (its automatic backups), the same way. */
export async function player(
  scheme = 'light',
  { presetServer = true, allSites = false, tracking = false, downloads = false } = {},
) {
  const ext = tempDir('slp-ext-');
  fs.cpSync(path.join(ROOT, 'apps/extension/dist/extension'), ext, { recursive: true });
  const mf = JSON.parse(fs.readFileSync(path.join(ext, 'manifest.json'), 'utf8'));
  // allSites: the permission to every site already given (the browser's prompt can't be clicked headless)
  fs.writeFileSync(
    path.join(ext, 'manifest.json'),
    JSON.stringify({
      ...mf,
      host_permissions: allSites ? ['<all_urls>'] : ['https://example.org/*'],
      permissions: [...mf.permissions, ...(tracking ? ['webNavigation'] : []), ...(downloads ? ['downloads'] : [])],
    }),
  );
  const profile = tempDir('slp-profile-');
  const ctx = await chromium.launchPersistentContext(profile, {
    env: fontEnv,
    headless: false,
    colorScheme: scheme,
    viewport: { width: 1280, height: 760 },
    locale: 'fr-FR',
    args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  });
  await ctx.route('https://example.org/**', r => r.fulfill({ contentType: 'text/html', body: PAGE }));
  await ctx.route(`${SITES.ok}/**`, r =>
    r.fulfill({
      contentType: 'text/html',
      body: r.request().url().endsWith('/page-2')
        ? site('Page 2 du site de test', '#2a6f97', '<p>On a suivi un lien.</p>')
        : site('Site de test', '#1b4b6e', '<p><a id="next" href="/page-2" style="color:#ffd166">Page suivante</a></p>'),
    }),
  );
  await ctx.route(`${SITES.refuse}/**`, r =>
    r.fulfill({ contentType: 'text/html', headers: { 'x-frame-options': 'DENY' }, body: site('Refus', '#7a2e2e', '') }),
  );
  await ctx.route(`${SITES.plain}/**`, r =>
    r.fulfill({ contentType: 'text/html', body: site('Page http', '#555', '') }),
  );
  // the http-only site: its https version doesn't answer (the Navigateur then tries http)
  await ctx.route(`${SITES.plain.replace('http:', 'https:')}/**`, r => r.abort('connectionrefused'));
  // the Navigateur's search (a text that is no address): a stand-in for Google's results
  await ctx.route('https://www.google.com/**', r =>
    r.fulfill({
      contentType: 'text/html',
      body: site('Recherche (test)', '#3c4a5c', `<p>${new URL(r.request().url()).searchParams.get('q')}</p>`),
    }),
  );
  const sw = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker'));
  for (let k = 0; k < 40 && !(await sw.evaluate(() => !!globalThis.chrome?.storage?.local)); k++)
    await new Promise(r => setTimeout(r, 100));
  // the server of this test, before the app reads its settings
  if (presetServer) await sw.evaluate(s => chrome.storage.local.set({ 'slp-device': { server: s } }), SERVER);
  const pressIcon = async page => {
    await page.bringToFront();
    await sw.evaluate(async url => {
      const [t] = await chrome.tabs.query({ active: true, url });
      await chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['panel.js'] });
    }, page.url());
  };
  /** The icon clicked on `page` (panel.js run in its tab, as background.js does): the panel's frame, once there.
   *  `size`: the panel's size first; `same`: the hidden panel's frame, shown again; else a new one, never `gone` (a
   *  frame removed may stay listed by Playwright a while). */
  const clickIcon = async (page, { size, same = null, gone = null } = {}) => {
    if (size) await sw.evaluate(s => chrome.storage.local.set({ panelSize: s }), size);
    await pressIcon(page);
    let frame = null;
    await until(
      async () =>
        !!(frame = page
          .frames()
          .find(f => f.url().includes(PANEL_URL) && (same ? f === same : f !== gone && !f.isDetached()))),
      10000,
    );
    if (!frame) throw new Error('the panel did not open');
    await frame.waitForSelector('#app header');
    await page.waitForTimeout(800); // headless Chromium drops clicks sent to a just-created extension frame
    return frame;
  };
  return {
    ctx,
    sw,
    clickIcon,
    /** The icon clicked, the panel not waited for (a click that closes it). */
    pressIcon,
    async open(size = { w: 780, h: 620 }) {
      const page = await ctx.newPage();
      await roomyWindow(page);
      await page.goto('https://example.org/');
      return { page, frame: await clickIcon(page, { size }) };
    },
    async close() {
      await ctx.close();
      fs.rmSync(profile, { recursive: true, force: true });
      fs.rmSync(ext, { recursive: true, force: true });
    },
  };
}

/** Headless Chromium (`--headless=new`) hit-tests a click sent into an out-of-process frame — the extension's panel —
 *  against its window's real content area, about 140 px shorter than the page's emulated viewport (the room of a
 *  browser bar it never draws): a click in the viewport's bottom 140 px never reached the panel, while the page itself
 *  received it. A real browser has no such strip. The window made taller than the viewport (the page still drawn at
 *  the viewport's size, the screenshots unchanged): every click lands. */
const WINDOW_ROOM = 240;
export async function roomyWindow(page) {
  const cdp = await page.context().newCDPSession(page);
  const { windowId, bounds } = await cdp.send('Browser.getWindowForTarget');
  const { width, height } = page.viewportSize();
  await cdp.send('Browser.setWindowBounds', {
    windowId,
    bounds: { width: Math.max(bounds.width, width), height: height + WINDOW_ROOM },
  });
  await cdp.detach();
}

/** The page's viewport set (Playwright then fits the window to it), its window made roomy again (`roomyWindow`). */
export async function setViewport(page, size) {
  await page.setViewportSize(size);
  await roomyWindow(page);
}

export function prepareShots() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
}
// E2E_DOM=<dir>: each shot also saves the panel's DOM (and its viewport, its colour scheme) there — to compare the
// computed styles of real screens before / after a change of the CSS, or the DOM of a view converted to React
export async function shot(page, name) {
  const dir = process.env.E2E_DOM,
    frame = dir && page.frames().find(f => f.url().includes('app/index.html'));
  if (frame) {
    fs.mkdirSync(dir, { recursive: true });
    const dom = await frame.evaluate(() => ({
      html: `<!doctype html>${document.documentElement.outerHTML}`,
      w: innerWidth,
      h: innerHeight,
      dark: matchMedia('(prefers-color-scheme: dark)').matches,
    }));
    fs.writeFileSync(path.join(dir, `${name}.json`), JSON.stringify(dom));
  }
  return page.screenshot({ path: path.join(OUT, `${name}.png`) });
}

/** The element `sel` has faded in (its opacity 1: a screenshot taken after its short fade). */
export const shown = (frame, sel) =>
  until(
    async () =>
      (await frame
        .locator(sel)
        .first()
        .evaluate(e => getComputedStyle(e).opacity)) === '1',
    2000,
  );

export { onTop } from './layers.mjs'; // the results and the tricks seen again over the table's pieces
