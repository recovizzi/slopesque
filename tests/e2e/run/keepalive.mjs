// The panel kept alive by its sound (openspec keep-panel-alive), B's usual panel (the access to every site given), the
// tone of the test site playing in the Navigateur: closed with ✕ → hidden, not unloaded (its frames there, the tone
// going on), the keyboard and the clicks back to the page, the note on the icon (its title; the image drawn, captured
// light and dark), as closed for the room — A sees B away, A's messages counted on B's icon; opened again by the icon
// → the same panel, the tone further on, no note, the badge cleared. Everything paused, closed with Échap → hidden,
// then unloaded after the delay (shortened in this development build: `slp-dev-keep-ms`). The Navigateur closed then
// the panel closed → unloaded at once. Run after soundSources() (no app open, B dark); left as found, `b.frame` the new
// panel's.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { OUT, check, until } from '../lib.mjs';
import { closeBrowser } from './browser.mjs';
import { say, scheme } from './helpers.mjs';
import { both, playSite } from './sound-site.mjs';

const PANEL = 'app/index.html?embed';
const DELAY = 8000;

export async function keepAlive({ B, a, b }) {
  const host = () =>
    b.page.evaluate(() => {
      const h = document.querySelector('slp-panel');
      return h ? getComputedStyle(h).display : 'gone';
    });
  const tabTitle = () =>
    B.sw.evaluate(async url => {
      const [t] = await chrome.tabs.query({ url });
      return chrome.action.getTitle({ tabId: t.id });
    }, b.page.url());
  const badge = () => B.sw.evaluate(() => chrome.action.getBadgeText({}));
  const fermer = () => b.frame.locator('#app header').getByRole('button', { name: 'Fermer', exact: true }).click();
  // by its label: hidden, the panel's frame is out of the accessibility tree (no role found)
  const speaking = () => b.frame.locator('.app-rail [aria-label="Navigateur, joue du son"]').count();
  // the icons the service worker gives the tab, recorded (its pixels, or its own icon put back)
  await B.sw.evaluate(() => {
    globalThis.__icons = [];
    const set = chrome.action.setIcon.bind(chrome.action);
    chrome.action.setIcon = d => {
      globalThis.__icons.push(
        d.imageData
          ? Object.fromEntries(Object.entries(d.imageData).map(([k, v]) => [k, [v.width, Array.from(v.data)]]))
          : 'default',
      );
      return set(d);
    };
  });
  await B.sw.evaluate(([key, ms]) => chrome.storage.local.set({ [key]: ms }), ['slp-dev-keep-ms', DELAY]);
  const name = await tabTitle();

  // playing, closed with ✕: hidden, the tone going on
  const site = await playSite(b, { kept: false });
  check(await until(async () => (await speaking()) === 1, 8000), 'keep-alive: the tone plays in the Navigateur');
  const t0 = await site.evaluate(() => document.getElementById('tone').currentTime);
  const box = await b.page.evaluate(() => document.querySelector('slp-panel').getBoundingClientRect().toJSON());
  await fermer();
  check(await until(async () => (await host()) === 'none'), 'keep-alive: closed while it plays: hidden, not unloaded');
  await b.page.waitForTimeout(1500);
  const t1 = await site.evaluate(() => document.getElementById('tone').currentTime);
  check(
    !b.frame.isDetached() &&
      !site.isDetached() &&
      t1 !== t0 &&
      !(await site.evaluate(() => document.getElementById('tone').paused)),
    `keep-alive: hidden, the site's tone goes on (${t0.toFixed(1)} s → ${t1.toFixed(1)} s)`,
  );
  await b.page.evaluate(() => {
    window.__got = [];
    addEventListener('keydown', e => window.__got.push(`key:${e.key}`));
    addEventListener('click', () => window.__got.push('click'));
  });
  await b.page.keyboard.press('k');
  await b.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const got = await b.page.evaluate(() => window.__got);
  check(got.includes('key:k') && got.includes('click'), `keep-alive: the keys and the clicks reach the page (${got})`);
  check(
    await until(async () => (await tabTitle()) === `${name} — le son continue, panneau caché`),
    `keep-alive: the icon's title says it (« ${await tabTitle()} »)`,
  );
  const icons = await B.sw.evaluate(() => globalThis.__icons);
  const drawn = icons.findLast(i => i !== 'default');
  check(!!drawn?.[16] && !!drawn?.[32], 'keep-alive: the icon with its note given to the tab, at 16 and 32 px');
  if (drawn) iconShots(drawn);

  // as closed for the room: A's messages counted on B's icon; A sees B away (30 s, then the 15 s grace)
  await say(a.frame, 'Tu écoutes quoi ?');
  await say(a.frame, 'Le panneau est caché ?');
  let woke = 0;
  check(
    await until(async () => {
      if ((await badge()) === '2') return true;
      if (Date.now() - woke > 12000) {
        woke = Date.now();
        await B.sw.evaluate(() => chrome.alarms.create('slp-unread', { when: Date.now() }));
      }
      return false;
    }, 60000),
    `keep-alive: hidden, A's two messages counted on B's icon (« ${await badge()} »)`,
  );
  const players = a.frame.locator('.drawer-left .tab', { hasText: 'Joueurs' });
  if (await players.count()) await players.click();
  const hugo = a.frame.locator('.person', { hasText: 'Hugo' });
  check(
    await until(async () => (await hugo.locator('.presence').count()) === 1, 70000),
    'keep-alive: hidden, B is away for A (the hidden tab’s 30 s, then the grace)',
  );
  check((await host()) === 'none' && (await speaking()) === 1, 'keep-alive: still hidden, still playing');

  // opened again by the icon: the same panel, the tone further on, no note, the badge cleared, B back
  const t2 = await site.evaluate(() => document.getElementById('tone').currentTime);
  const frame = await icon(B, b.page, b.frame);
  check(
    frame === b.frame && (await host()) === 'block' && (await speaking()) === 1,
    'keep-alive: opened again by the icon: the same panel, shown, the tone playing',
  );
  check(
    (await site.evaluate(() => document.getElementById('tone').currentTime)) !== t2 &&
      (await b.page.evaluate(() => document.activeElement?.localName)) === 'slp-panel',
    'keep-alive: the media where it went on, the focus in the panel',
  );
  check(await until(async () => (await tabTitle()) === name), 'keep-alive: the icon as it was');
  check(await until(async () => (await badge()) === '', 8000), 'keep-alive: shown again, the badge cleared');
  check(
    await until(async () => (await hugo.locator('.presence').count()) === 0, 20000),
    'keep-alive: shown again, B back for A',
  );
  await b.frame.locator('.app-pane[data-app="web"]').getByRole('combobox', { name: 'Adresse du site' }).hover();
  await both(b, '53b-keepalive-reopened');

  // everything paused, closed with Échap: hidden, then unloaded after the delay
  await b.frame.getByRole('group', { name: 'Son de Slopesque' }).locator('.snd-play').click();
  check(await until(async () => (await speaking()) === 0), 'keep-alive: the player’s pause: nothing plays');
  await b.frame.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await b.page.keyboard.press('Escape');
  const closedAt = Date.now();
  check(await until(async () => (await host()) === 'none'), 'keep-alive: all paused, closed with Échap: hidden');
  check(
    await until(async () => (await host()) === 'gone', 4 * DELAY),
    `keep-alive: nothing played again: unloaded after the delay (${Date.now() - closedAt} ms, ${DELAY} ms asked)`,
  );
  check(Date.now() - closedAt >= DELAY - 500, 'keep-alive: not before the delay');
  check(await until(async () => (await tabTitle()) === name), 'keep-alive: unloaded, the icon as it was');

  // the Navigateur closed (its source gone), then the panel closed: unloaded at once
  b.frame = await icon(B, b.page, null, b.frame);
  // the Navigateur found again with the panel, on the test site: its tone started again
  const go = b.frame.locator('.app-pane[data-app="web"]').frameLocator('iframe.browser-frame').locator('#go');
  await until(async () => {
    await go.click({ timeout: 2000 });
    return (await speaking()) === 1;
  }, 15000);
  check(await until(async () => (await speaking()) === 1, 8000), 'keep-alive: opened again, the tone plays again');
  await closeBrowser(b.frame);
  await fermer();
  check(
    await until(async () => (await host()) === 'gone', 2000),
    'keep-alive: the Navigateur closed, then the panel: unloaded at once',
  );

  // as found: the panel open, B dark, no app open; the delay as published
  await B.sw.evaluate(key => chrome.storage.local.remove(key), 'slp-dev-keep-ms');
  b.frame = await icon(B, b.page, null, b.frame);
  await scheme(b, 'dark');
}

/** The icon clicked (panel.js in the tab of `page`, as background.js does): the panel's frame, once there — `same`, the
 *  hidden panel's shown again; else a new one, never `gone` (a frame removed may stay listed by Playwright a while). */
async function icon(B, page, same = null, gone = null) {
  await page.bringToFront();
  await B.sw.evaluate(async url => {
    const [t] = await chrome.tabs.query({ url });
    await chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['panel.js'] });
  }, page.url());
  let frame = null;
  await until(
    async () =>
      !!(frame = page
        .frames()
        .find(f => f.url().includes(PANEL) && (same ? f === same : f !== gone && !f.isDetached()))),
    10000,
  );
  if (!frame) throw new Error('the panel did not open again');
  await frame.waitForSelector('#app header');
  await page.waitForTimeout(800); // headless Chromium drops clicks sent to a just-created extension frame
  return frame;
}

/** The icon with its note as the browser was given it, at 16 px (1×, then 8×) and 32 px (1×, then 8×), on a light
 *  toolbar and a dark one: drawn here, pixel by pixel (no page opened: a page opened then closed in B's browser leaves
 *  the panels framed after it deaf to the mouse, headless). */
function iconShots(drawn) {
  const pieces = [
    [16, 1],
    [16, 8],
    [32, 1],
    [32, 4],
  ];
  for (const [bg, file] of [
    [[0xf1, 0xf3, 0xf4], '53a-keepalive-icon'],
    [[0x35, 0x36, 0x3a], '53a-keepalive-icon-dark'],
  ]) {
    const W = 470,
      H = 176,
      out = new PNG({ width: W, height: H });
    for (let i = 0; i < W * H; i++) out.data.set([...bg, 255], i * 4);
    let x0 = 24;
    for (const [size, k] of pieces) {
      const [w, data] = drawn[size],
        y0 = Math.round((H - w * k) / 2);
      for (let y = 0; y < w * k; y++)
        for (let x = 0; x < w * k; x++) {
          const s = (Math.floor(y / k) * w + Math.floor(x / k)) * 4,
            d = ((y0 + y) * W + x0 + x) * 4,
            a = data[s + 3] / 255;
          for (let c = 0; c < 3; c++) out.data[d + c] = Math.round(data[s + c] * a + out.data[d + c] * (1 - a));
        }
      x0 += w * k + 32;
    }
    fs.writeFileSync(path.join(OUT, `${file}.png`), PNG.sync.write(out));
  }
}
