// End-to-end helpers: the built server (dist/) on its own port with the development services, the admin console,
// and browsers loaded with the built extension, each with its own profile (its own device storage, its own code).
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

export const ROOT = path.resolve(import.meta.dirname, '../..');
export const OUT = path.join(ROOT, 'tests/e2e/shots');
// E2E_STACK=1: against the production stack running on this Docker (`pnpm stack:up`, port 23180) instead of dist/;
// infra/.env then needs CODE_ATTEMPTS_PER_MINUTE=1000 (the test makes many accounts from one address) and
// ROBOT_DELAY_MS=60 (the card robots play fast enough for the test's waits)
export const STACK = process.env.E2E_STACK === '1';
// E2E_PORT: another port for the built server, to run several suites at once (worktrees)
export const PORT = STACK ? 23180 : Number(process.env.E2E_PORT ?? 23198),
  SERVER = `http://localhost:${PORT}`;
const compose = [
  'compose',
  '-f',
  path.resolve(import.meta.dirname, '../../infra/docker-compose.prod.yml'),
  '--env-file',
  path.resolve(import.meta.dirname, '../../infra/.env'),
];
// a Redis database of its own per port (E2E_REDIS_DB to choose it): suites run at once (worktrees) share one address,
// and the server counts wrong account codes per address in Redis — one suite's tries would lock the other's
const REDIS_DB = Number(process.env.E2E_REDIS_DB ?? 1 + (Math.floor(PORT / 100) % 15));
const env = {
  ...process.env,
  PORT: String(PORT),
  PUBLIC_URL: SERVER,
  REDIS_URL: `${process.env.E2E_REDIS_URL ?? 'redis://localhost:23379'}/${REDIS_DB}`,
  LOG_LEVEL: 'warn',
  CODE_ATTEMPTS_PER_MINUTE: '1000',
  ROBOT_DELAY_MS: process.env.ROBOT_DELAY_MS ?? '60',
  KLIPY_API_KEY: '',
  GIPHY_API_KEY: '',
  KLIPY_API_KEY_WITH_AD: '',
}; // no GIF key: the test spends no credit
const serverDir = path.join(ROOT, 'apps/server');

let failed = 0;
export const check = (ok, msg) => {
  console.log(`${ok ? '✓' : '✗'} ${msg}`);
  if (!ok) failed++;
};
export const failures = () => failed;
// The time this process really ran: a host that freezes for seconds (a paused virtual machine) must not use up a wait
// while nothing could happen, the browsers and the server frozen too — each tick counts for at most 250 ms.
let ran = 0,
  last = performance.now();
setInterval(() => {
  const now = performance.now();
  ran += Math.min(now - last, 250);
  last = now;
}, 50).unref();
const running = () => ran + Math.min(performance.now() - last, 250);

/** Polls `fn` until it is true, for `ms` of running time (see above); false when it never was. */
export const until = async (fn, ms = 5000) => {
  const end = running() + ms;
  while (running() < end) {
    try {
      if (await fn()) return true;
    } catch {
      /* not yet */
    }
    await new Promise(r => setTimeout(r, 100));
  }
  return false;
};

let server = null;
process.on('exit', () => server?.kill());
// a failing step: the server stopped for good (the port free) before leaving, so the next suite can start its own
process.on('uncaughtException', async e => {
  console.error(e);
  await stopServer().catch(() => {});
  process.exit(1);
});
/** Nothing listens on the port (the server it binds to: 0.0.0.0). */
const portFree = () =>
  new Promise(resolve => {
    const probe = net.createServer().once('error', () => resolve(false));
    probe.once('listening', () => probe.close(() => resolve(true))).listen(PORT, '0.0.0.0');
  });
export async function startServer() {
  if (STACK) {
    execFileSync('docker', [...compose, 'start', 'server'], { stdio: 'ignore' });
    if (!(await until(async () => (await fetch(`${SERVER}/api/health`)).ok, 60000)))
      throw new Error("the stack's server did not start");
    return;
  }
  // a server still on the port (the previous suite's, still stopping) would answer the health check, then go away
  if (!(await until(portFree, 15000))) throw new Error(`port ${PORT} still taken: another server runs there`);
  const s = (server = spawn(process.execPath, ['dist/main.js'], {
    cwd: serverDir,
    env,
    stdio: ['ignore', 'inherit', 'inherit'],
  }));
  let exit = null;
  s.once('exit', code => {
    exit = code ?? 'signal';
  });
  if (!(await until(async () => exit !== null || (await fetch(`${SERVER}/api/health`)).ok, 15000)) || exit !== null) {
    if (server === s) server = null;
    s.kill();
    throw new Error(exit !== null ? `the server stopped at start (${exit})` : 'the server did not start');
  }
}
export async function stopServer() {
  if (STACK) {
    execFileSync('docker', [...compose, 'stop', 'server'], { stdio: 'ignore' });
    return;
  }
  if (!server) return;
  const s = server;
  server = null;
  if (s.exitCode === null && s.signalCode === null) {
    const gone = new Promise(r => s.once('exit', r));
    s.kill();
    // a server that doesn't stop within 10 s is killed outright
    if (!(await Promise.race([gone.then(() => true), new Promise(r => setTimeout(r, 10000, false))]))) {
      s.kill('SIGKILL');
      await gone;
    }
  }
  if (!(await until(portFree, 5000))) throw new Error(`port ${PORT} still taken after the server stopped`);
}
export const admin = (...args) =>
  STACK
    ? execFileSync('docker', [...compose, 'exec', '-T', 'server', 'admin', ...args], { encoding: 'utf8' })
    : execFileSync(process.execPath, ['dist/admin.js', ...args], { cwd: serverDir, env, encoding: 'utf8' });

// Colour emoji in the screenshots: headless Chromium on Linux may have no emoji font. Noto Color Emoji, downloaded once
// into tests/e2e/.cache/ (git-ignored), is given to the test browser only, through fontconfig.
async function emojiFont() {
  if (process.platform !== 'linux') return undefined;
  const dir = path.join(ROOT, 'tests/e2e/.cache/fonts'),
    file = path.join(dir, 'NotoColorEmoji.ttf');
  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(file)) {
    try {
      const r = await fetch('https://raw.githubusercontent.com/googlefonts/noto-emoji/v2.047/fonts/NotoColorEmoji.ttf');
      if (!r.ok) throw new Error(String(r.status));
      fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    } catch (e) {
      console.warn(`emoji font not downloaded (${e.message})`);
      return undefined;
    }
  }
  const conf = path.join(dir, 'fonts.conf');
  fs.writeFileSync(
    conf,
    `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><include ignore_missing="yes">/etc/fonts/fonts.conf</include><dir>${dir}</dir><cachedir>${path.join(dir, 'cache')}</cachedir></fontconfig>`,
  );
  return { ...process.env, FONTCONFIG_FILE: conf };
}
const fontEnv = await emojiFont();

const PAGE = `<!doctype html><html lang="fr"><body style="margin:0;font:16px system-ui;background:#e9eef3">
  <div style="padding:40px;max-width:620px;color:#556"><h1>Une page quelconque</h1>${'<p>Lorem ipsum dolor sit amet. '.repeat(12)}</p></div></body></html>`;

export const WEB = { ok: 'https://lowtide.test', other: 'https://autre.test', down: 'https://down.test' };

/** A browser with the extension (a copy allowed on the test page), as a new player. */
export async function player(scheme = 'light', { presetServer = true, allSites = false } = {}) {
  const ext = fs.mkdtempSync(path.join(os.tmpdir(), 'slp-ext-'));
  fs.cpSync(path.join(ROOT, 'apps/extension/dist/extension'), ext, { recursive: true });
  const mf = JSON.parse(fs.readFileSync(path.join(ext, 'manifest.json'), 'utf8'));
  // allSites: the permission to every site already given (the browser's prompt can't be clicked headless)
  fs.writeFileSync(
    path.join(ext, 'manifest.json'),
    JSON.stringify({
      ...mf,
      host_permissions: allSites ? ['<all_urls>'] : ['https://example.org/*', ...Object.values(WEB).map(o => `${o}/*`)],
    }),
  );
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'slp-profile-'));
  const ctx = await chromium.launchPersistentContext(profile, {
    env: fontEnv,
    headless: false,
    colorScheme: scheme,
    viewport: { width: 1280, height: 760 },
    locale: 'fr-FR',
    args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  });
  await ctx.route('https://example.org/**', r => r.fulfill({ contentType: 'text/html', body: PAGE }));
  // the integration's test sites (served here: the tests don't depend on a tunnel): Low Tide, another game, a site down
  const game = (
    title,
    bg,
  ) => `<!doctype html><html><head><title>${title}</title><link rel="manifest" href="index.manifest.json"></head>
    <body style="margin:0;height:100vh;display:grid;place-items:center;background:${bg};color:#fff;font:700 28px system-ui">${title} (page de test)</body></html>`;
  for (const [origin, title, bg] of [
    [WEB.ok, 'Low Tide', '#2a6f97'],
    [WEB.other, 'Autre jeu', '#7a2e2e'],
  ]) {
    await ctx.route(`${origin}/**`, r =>
      r.request().url().endsWith('manifest.json')
        ? r.fulfill({ contentType: 'application/json', body: JSON.stringify({ name: title }) })
        : r.fulfill({ contentType: 'text/html', body: game(title, bg) }),
    );
  }
  await ctx.route(`${WEB.down}/**`, r => r.abort());
  const sw = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker'));
  for (let k = 0; k < 40 && !(await sw.evaluate(() => !!globalThis.chrome?.storage?.local)); k++)
    await new Promise(r => setTimeout(r, 100));
  // the server of this test, before the app reads its settings
  if (presetServer) await sw.evaluate(s => chrome.storage.local.set({ 'slp-device': { server: s } }), SERVER);
  return {
    ctx,
    sw,
    async open(size = { w: 780, h: 620 }) {
      await sw.evaluate(s => chrome.storage.local.set({ panelSize: s }), size);
      const page = await ctx.newPage();
      await page.goto('https://example.org/');
      await sw.evaluate(async () => {
        const [t] = await chrome.tabs.query({ active: true, url: 'https://example.org/*' });
        await chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['panel.js'] });
      });
      let frame = null;
      for (let k = 0; k < 40 && !frame; k++) {
        await page.waitForTimeout(250);
        frame = page.frames().find(f => f.url().includes('app/index.html?embed'));
      }
      if (!frame) throw new Error('the panel did not open');
      await frame.waitForSelector('#app header');
      await page.waitForTimeout(800); // headless Chromium drops clicks sent to a just-created extension frame
      return { page, frame };
    },
    async close() {
      await ctx.close();
      fs.rmSync(profile, { recursive: true, force: true });
      fs.rmSync(ext, { recursive: true, force: true });
    },
  };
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

/** The element `sel` is the topmost one at its centre and near its top (the results over the seats, the tricks seen
 *  again): a view the pointer goes through is made hit-testable for the measure only, in the same task (no pointer
 *  event in between). None found: false. */
export const onTop = (frame, sel) =>
  frame.evaluate(sel => {
    const el = document.querySelector(sel);
    if (!el) return false;
    const was = el.style.pointerEvents;
    el.style.pointerEvents = 'auto';
    const r = el.getBoundingClientRect(),
      x = r.x + r.width / 2,
      hits = [r.y + 6, r.y + r.height / 4, r.y + r.height / 2].map(y => document.elementFromPoint(x, y));
    el.style.pointerEvents = was;
    return hits.every(h => el.contains(h));
  }, sel);
