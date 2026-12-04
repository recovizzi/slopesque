// SPIKE (not part of any suite; real network): the chat's YouTube player framed by a page of a web server (a wrapper
// with the IFrame API), framed by an extension page itself framed by a site, as the panel is (openspec:
// fix-chat-youtube). Checks: one click plays with sound (no autoplay flag; the extension frame with or without
// `allow="autoplay"`), the wrapper relays the state, the panel's commands (pause, play, volume) work, and moving the
// wrapper's frame with moveBefore keeps the video playing.
//   SPIKE_CHROME=<path to a chrome binary> node tests/e2e/spike/youtube-wrapper.mjs [autoplay]
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { ROOT } from '../lib.mjs';

const ID = process.env.SPIKE_VIDEO ?? 'dQw4w9WgXcQ';
const DELEGATE = process.argv[2] === 'autoplay';
const WRAPPER_JS = `
const id = location.pathname.split('/').pop();
const parentOrigin = location.ancestorOrigins?.[0] ?? '*';
const send = m => parent.postMessage({ slp: 'embed', ...m }, parentOrigin);
let player;
window.onYouTubeIframeAPIReady = () => {
  player = new YT.Player('player', {
    host: 'https://www.youtube-nocookie.com', videoId: id, width: '100%', height: '100%',
    playerVars: { autoplay: 1, playsinline: 1, rel: 0 },
    events: {
      onReady: () => send({ type: 'ready', title: player.getVideoData().title }),
      onStateChange: e => send({ type: 'state', state: e.data, time: player.getCurrentTime(), volume: player.getVolume(), muted: player.isMuted() }),
    },
  });
};
setInterval(() => player?.getCurrentTime && send({ type: 'time', time: player.getCurrentTime(), state: player.getPlayerState() }), 1000);
addEventListener('message', e => {
  if (e.source !== parent || e.data?.slp !== 'embed') return;
  const c = e.data;
  if (c.command === 'play') player.playVideo();
  if (c.command === 'pause') player.pauseVideo();
  if (c.command === 'volume') player.setVolume(c.volume);
});
const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.append(s);`;
const server = http.createServer((req, res) => {
  if (req.url === '/embed.js') {
    res.writeHead(200, { 'content-type': 'text/javascript' });
    return res.end(WRAPPER_JS);
  }
  res.writeHead(200, { 'content-type': 'text/html', 'referrer-policy': 'strict-origin-when-cross-origin' });
  res.end('<!doctype html><body style="margin:0"><div id="player"></div><script src="/embed.js"></script></body>');
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const WRAP = `http://localhost:${server.address().port}/embed/youtube/${ID}`;

const ext = fs.mkdtempSync(path.join(os.tmpdir(), 'slp-yt-ext-'));
fs.cpSync(path.join(ROOT, 'apps/extension/dist/extension'), ext, { recursive: true });
const mf = JSON.parse(fs.readFileSync(path.join(ext, 'manifest.json'), 'utf8'));
fs.writeFileSync(
  path.join(ext, 'manifest.json'),
  JSON.stringify({
    ...mf,
    web_accessible_resources: [{ resources: ['app/*', 'blank.html'], matches: ['<all_urls>'] }],
  }),
);
// the panel's stand-in: a button that frames the wrapper (inline scripts are refused: a file of its own)
fs.writeFileSync(
  path.join(ext, 'blank.html'),
  '<!doctype html><body style="margin:0"><button id="go">play</button><div id="slot"></div><div id="park"></div>' +
    '<script src="blank.js"></script></body>',
);
fs.writeFileSync(
  path.join(ext, 'blank.js'),
  `window.log = [];
  addEventListener('message', e => e.data?.slp === 'embed' && log.push(e.data));
  document.getElementById('go').onclick = () => {
    const f = document.createElement('iframe');
    f.src = new URLSearchParams(location.search).get('src');
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.style.cssText = 'border:0;width:480px;height:270px';
    document.getElementById('slot').append(f);
    window.player = f;
  };`,
);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'slp-yt-profile-'));
const ctx = await chromium.launchPersistentContext(profile, {
  headless: false,
  executablePath: process.env.SPIKE_CHROME || undefined,
  viewport: { width: 900, height: 700 },
  args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
});
const sw = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker'));
const extId = new URL(sw.url()).host;
const panelSrc = `chrome-extension://${extId}/blank.html?src=${encodeURIComponent(WRAP)}`;
await ctx.route('https://example.org/**', r =>
  r.fulfill({
    contentType: 'text/html',
    body: `<body><iframe id="panel" src="${panelSrc}" ${DELEGATE ? 'allow="autoplay; fullscreen"' : 'allow="fullscreen"'}
      style="border:0;width:600px;height:600px"></iframe></body>`,
  }),
);
const page = await ctx.newPage();
await page.goto('https://example.org/');
const panel = await (await page.waitForSelector('#panel')).contentFrame();
await panel.waitForSelector('#go');
console.log(
  `browser ${ctx.browser()?.version() ?? '(persistent)'} moveBefore: ${await panel.evaluate(() => 'moveBefore' in Element.prototype)} delegate autoplay: ${DELEGATE}`,
);
await panel.click('#go');
const video = async () => {
  const yt = page.frames().find(f => /youtube-nocookie\.com\/embed\//.test(f.url()));
  return yt
    ? yt
        .evaluate(() => {
          const v = document.querySelector('video');
          const err = /Error 15\d/.test(document.body.innerText) ? 'ERROR ' : '';
          return v
            ? `${err}t=${v.currentTime.toFixed(1)} paused=${v.paused} muted=${v.muted} vol=${v.volume.toFixed(2)}`
            : `${err}no video`;
        })
        .catch(e => e.message.split('\n')[0])
    : 'no frame';
};
const states = async () =>
  (
    await panel.evaluate(() =>
      window.log
        .filter(m => m.type !== 'time')
        .map(m => (m.type === 'ready' ? `ready(${m.title})` : `state ${m.state}`)),
    )
  ).join(', ');
await page.waitForTimeout(6000);
console.log('after click   ', await video(), '|', await states());
await panel.evaluate(() => window.player.contentWindow.postMessage({ slp: 'embed', command: 'pause' }, '*'));
await page.waitForTimeout(1500);
console.log('after pause   ', await video());
await panel.evaluate(() =>
  window.player.contentWindow.postMessage({ slp: 'embed', command: 'volume', volume: 25 }, '*'),
);
await panel.evaluate(() => window.player.contentWindow.postMessage({ slp: 'embed', command: 'play' }, '*'));
await page.waitForTimeout(2500);
console.log('after play+25 ', await video());
const moved = await panel.evaluate(() => {
  const park = document.getElementById('park');
  if (!('moveBefore' in Element.prototype)) return 'no moveBefore';
  park.moveBefore(window.player, null);
  return 'moved';
});
await page.waitForTimeout(3000);
console.log(`after ${moved}  `, await video(), '| parent:', await panel.evaluate(() => window.player.parentElement.id));
console.log('states        ', await states());
await page.screenshot({ path: path.join(os.tmpdir(), 'slp-yt-wrapper.png') });
await ctx.close();
server.close();
fs.rmSync(profile, { recursive: true, force: true });
fs.rmSync(ext, { recursive: true, force: true });
