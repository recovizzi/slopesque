// SPIKE (not part of any suite; real network): why the chat's YouTube player shows « Erreur 153 » in the panel, and
// what makes it play (openspec: fix-chat-youtube). A copy of the built extension gets a blank page of its own; each case
// frames a YouTube embed one way, then reads the player's state inside YouTube's frame (its error, or the video's time
// once played) and the Referer the embed request carried.
//   node tests/e2e/spike/youtube-embed.mjs [case…]   cases: see CASES below (all by default)
// Needs `pnpm build` (apps/extension/dist). No account: a fresh profile, never signed in.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { ROOT } from '../lib.mjs';

const ID = process.env.SPIKE_VIDEO ?? 'dQw4w9WgXcQ';
const NOCOOKIE = `https://www.youtube-nocookie.com/embed/${ID}?autoplay=1`,
  YOUTUBE = `https://www.youtube.com/embed/${ID}?autoplay=1`;

// a stand-in for a page of our own server: the player framed by a web page (the wrapper), itself framed by the panel
const wrapper = http.createServer((req, res) => {
  const src = new URL(req.url, 'http://x').searchParams.get('src');
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end(`<!doctype html><body style="margin:0"><iframe src="${src}" style="border:0;width:100%;height:100vh"
    allow="autoplay; encrypted-media; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe></body>`);
});
await new Promise(r => wrapper.listen(0, '127.0.0.1', r));
const WRAP = `http://localhost:${wrapper.address().port}/wrap?src=`;

const CASES = {
  'ext-nocookie': { src: NOCOOKIE },
  'ext-youtube': { src: YOUTUBE },
  'ext-nocookie-origin': { src: `${NOCOOKIE}&enablejsapi=1&origin=https://slopesque.example` },
  'ext-nocookie-dnr': { src: NOCOOKIE, dnr: true },
  'ext-youtube-dnr': { src: YOUTUBE, dnr: true },
  'ext-wrap-nocookie': { src: WRAP + encodeURIComponent(NOCOOKIE) },
  'ext-wrap-youtube': { src: WRAP + encodeURIComponent(YOUTUBE) },
  'web-nocookie': { src: NOCOOKIE, web: true }, // control: a plain web page framing it
};
const only = process.argv.slice(2);

const ext = fs.mkdtempSync(path.join(os.tmpdir(), 'slp-yt-ext-'));
fs.cpSync(path.join(ROOT, 'apps/extension/dist/extension'), ext, { recursive: true });
const mf = JSON.parse(fs.readFileSync(path.join(ext, 'manifest.json'), 'utf8'));
fs.writeFileSync(
  path.join(ext, 'manifest.json'),
  JSON.stringify({ ...mf, host_permissions: ['https://*.youtube.com/*', 'https://*.youtube-nocookie.com/*'] }),
);
fs.writeFileSync(path.join(ext, 'blank.html'), '<!doctype html><title>blank</title><body style="margin:0"></body>');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'slp-yt-profile-'));
const ctx = await chromium.launchPersistentContext(profile, {
  headless: false,
  viewport: { width: 900, height: 600 },
  args: [
    '--headless=new',
    '--autoplay-policy=no-user-gesture-required',
    `--disable-extensions-except=${ext}`,
    `--load-extension=${ext}`,
  ],
});
await ctx.route('https://example.org/**', r => r.fulfill({ contentType: 'text/html', body: '<body></body>' }));
const sw = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker'));
const extId = new URL(sw.url()).host;
const seen = [];
ctx.on('request', q => {
  if (/\/embed\//.test(q.url()) && q.resourceType() === 'document')
    seen.push(`${new URL(q.url()).host} referer=${q.headers().referer ?? '(none)'}`);
});

for (const [name, c] of Object.entries(CASES)) {
  if (only.length && !only.includes(name)) continue;
  seen.length = 0;
  await sw.evaluate(
    async ({ on, extId }) => {
      await chrome.declarativeNetRequest.updateSessionRules({
        removeRuleIds: [77],
        addRules: on
          ? [
              {
                id: 77,
                priority: 1,
                action: {
                  type: 'modifyHeaders',
                  requestHeaders: [{ header: 'referer', operation: 'set', value: 'https://slopesque.example/' }],
                },
                condition: {
                  requestDomains: ['youtube.com', 'youtube-nocookie.com'],
                  resourceTypes: ['sub_frame'],
                  initiatorDomains: [extId],
                },
              },
            ]
          : [],
      });
    },
    { on: !!c.dnr, extId },
  );
  const page = await ctx.newPage();
  await page.goto(c.web ? 'https://example.org/' : `chrome-extension://${extId}/blank.html`);
  await page.evaluate(src => {
    const f = document.createElement('iframe');
    Object.assign(f, { src, referrerPolicy: 'strict-origin-when-cross-origin', allowFullscreen: true });
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.style.cssText = 'border:0;width:640px;height:360px';
    document.body.append(f);
  }, c.src);
  let state = 'no player frame';
  for (let k = 0; k < 40; k++) {
    await page.waitForTimeout(500);
    const yt = page.frames().find(f => /\/embed\//.test(f.url()));
    if (!yt) continue;
    state = await yt
      .evaluate(() => {
        const err = document.querySelector('.ytp-error');
        if (err && getComputedStyle(err).display !== 'none') return `ERROR ${err.innerText.replace(/\s+/g, ' ')}`;
        const v = document.querySelector('video');
        if (v && v.currentTime > 0.5) return `PLAYING t=${v.currentTime.toFixed(1)}`;
        document.querySelector('.ytp-large-play-button')?.click();
        return `waiting (video: ${!!v})`;
      })
      .catch(e => `eval failed: ${e.message.split('\n')[0]}`);
    if (/^(ERROR|PLAYING)/.test(state)) break;
  }
  await page.screenshot({ path: path.join(os.tmpdir(), `slp-yt-${name}.png`) });
  console.log(`${name.padEnd(22)} ${state}\n${''.padEnd(22)} ${seen.join(' | ')}`);
  await page.close();
}
await ctx.close();
wrapper.close();
fs.rmSync(profile, { recursive: true, force: true });
fs.rmSync(ext, { recursive: true, force: true });
