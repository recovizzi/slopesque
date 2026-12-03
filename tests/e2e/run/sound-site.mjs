// The sound's test site (openspec add-sound-player), served by the harness (no network): a page with a looping tone
// (a generated WAV, 440 Hz) that the site sets to 80 % before it plays, started by its button (a click in the frame: a
// user's gesture); and what the e2e reads behind the hook: the media's real volume (in an isolated world of the frame,
// over CDP — the page's world reads the site's own value), the header's phases as they change (a MutationObserver).
import { shot, until } from '../lib.mjs';
import { openBrowser } from './browser.mjs';
import { scheme } from './helpers.mjs';

export const SOUND_SITE = 'https://son.test';
export const TITLE = 'Morceau de test';

function wav(seconds = 20) {
  const rate = 8000,
    n = rate * seconds,
    b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); // PCM
  b.writeUInt16LE(1, 22); // mono
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 6000), 44 + i * 2);
  return b;
}
const WAV = wav();
const PAGE = `<!doctype html><html lang="fr"><head><title>${TITLE}</title></head>
<body style="margin:0;padding:32px;font:18px system-ui;background:#2d3a5c;color:#fff"><h1>${TITLE}</h1>
<audio id="tone" src="/tone.wav" loop></audio>
<button id="go" style="font:inherit;padding:8px 16px" onclick="document.getElementById('tone').play()">Lancer le son</button>
<script>document.getElementById('tone').volume = 0.8</script></body></html>`;
// SON-004: the same tone, and what a site does when it leaves it — another page without a reload (a single-page site:
// its media unloaded, as YouTube does), the media removed, a link to another page (a silent one)
const LEAVING = PAGE.replace(
  '</button>',
  `</button> <button id="spa" style="font:inherit;padding:8px 16px">Autre page sans recharger</button>
<button id="drop" style="font:inherit;padding:8px 16px">Retirer le son</button>
<a id="next" href="/autre" style="color:#ffd166">Une page sans son</a>
<script>
document.getElementById('spa').onclick = () => {
  const a = document.getElementById('tone');
  a.removeAttribute('src');
  a.load();
  history.pushState(null, '', '/ailleurs');
  document.title = document.querySelector('h1').textContent = 'Ailleurs';
};
document.getElementById('drop').onclick = () => document.getElementById('tone').remove();
</script>`,
);
const SILENT =
  '<!doctype html><html lang="fr"><head><title>Sans son</title></head><body><h1>Sans son</h1></body></html>';
// SON-005: a sound never put in the page that starts by itself, as Deezer's player does — `new Audio()`, `autoplay`
// then `src`, no play() — paused and emptied by the site; and a short one (`setAttribute('autoplay')`) that ends
export const OFF_PAGE_TITLE = 'Son hors de la page';
const SHORT = wav(3);
const OFF_PAGE = `<!doctype html><html lang="fr"><head><title>${OFF_PAGE_TITLE}</title></head>
<body style="margin:0;padding:32px;font:18px system-ui;background:#2d3a5c;color:#fff"><h1>${OFF_PAGE_TITLE}</h1>
<button id="go">Lancer</button> <button id="pause">Pause du site</button> <button id="empty">Vider</button>
<button id="short">Un son court</button>
<script>
const $ = id => document.getElementById(id);
$('go').onclick = () => {
  const a = (window.__a = new Audio());
  a.autoplay = true;
  a.loop = true;
  a.src = '/tone.wav';
};
$('pause').onclick = () => window.__a.pause();
$('empty').onclick = () => {
  window.__a.removeAttribute('src');
  window.__a.load();
};
$('short').onclick = () => {
  const s = (window.__s = new Audio());
  s.setAttribute('autoplay', '');
  s.src = '/court.wav';
};
</script></body></html>`;

/** The test site served in the player `P`'s browser (`/quitter`: its page with the ways to leave the tone;
 *  `/hors-page`: the sound never put in the page). */
export async function serveSoundSite(P) {
  await P.ctx.route(`${SOUND_SITE}/**`, r => {
    const path = new URL(r.request().url()).pathname;
    if (path === '/tone.wav') return r.fulfill({ contentType: 'audio/wav', body: WAV });
    if (path === '/court.wav') return r.fulfill({ contentType: 'audio/wav', body: SHORT });
    const pages = { '/quitter': LEAVING, '/autre': SILENT, '/hors-page': OFF_PAGE };
    const body = pages[path] ?? PAGE;
    return r.fulfill({ contentType: 'text/html', body });
  });
}

/** The site's frame in the page of `p`, once loaded. */
export async function siteFrame(p) {
  let f = null;
  await until(async () => !!(f = p.page.frames().find(x => x.url().startsWith(SOUND_SITE))), 8000);
  return f;
}

/** What the site's page reads (its own volume, paused) and the real volume of its media, in an isolated world. */
export async function tone(P, frame) {
  const page = await frame.evaluate(() => {
    const a = document.getElementById('tone');
    return { volume: a.volume, paused: a.paused };
  });
  const s = await P.ctx.newCDPSession(frame);
  try {
    const { frameTree } = await s.send('Page.getFrameTree');
    const { executionContextId } = await s.send('Page.createIsolatedWorld', {
      frameId: frameTree.frame.id,
      worldName: 'e2e-native',
    });
    const { result } = await s.send('Runtime.evaluate', {
      contextId: executionContextId,
      expression: "document.getElementById('tone').volume",
      returnByValue: true,
    });
    return { ...page, real: result.value };
  } finally {
    await s.detach().catch(() => {});
  }
}
/** The real volume is `want` (within a rounding). */
export const near = (x, want) => Math.abs(x - want) < 0.005;

/** The header's slot: its phases recorded from now, with their time (Date.now()). */
export async function watchSlot(frame) {
  await frame.evaluate(() => {
    const s = document.querySelector('.snd-slot');
    window.__sndPhases = [];
    new MutationObserver(() => window.__sndPhases.push([Date.now(), s.className])).observe(s, {
      attributes: true,
      attributeFilter: ['class'],
    });
  });
}
/** The phases seen since watchSlot: [time, phase]. */
export const phases = frame =>
  frame.evaluate(() => window.__sndPhases.map(([t, c]) => [t, c.match(/is-([a-z-]+)/)?.[1] ?? c]));
/** The slot's phase now (title, title-out, player-in, player, player-out, title-in). */
export const phaseOf = frame =>
  frame.locator('.snd-slot').evaluate(s => s.className.match(/is-([a-z-]+)/)?.[1] ?? s.className);

/** The computed colour of `--danger` in `frame` (the muted value's red). */
export const danger = frame =>
  frame.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--danger)';
    document.body.append(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    return c;
  });

/** The hook is in the site's page (its play() is not the browser's). */
export const hooked = f => f.evaluate(() => !HTMLMediaElement.prototype.play.toString().includes('[native code]'));
/** The Navigateur opened on the test site in the panel `p` (`kept`: the app already open on the device, shown by its
 *  bubble), its tone started by a click; the site's frame. */
export async function playSite(p, { kept = false } = {}) {
  if (kept) {
    const bubble = p.frame.locator('.app-rail').getByRole('button', { name: 'Navigateur', exact: true });
    await until(async () => (await bubble.count()) === 1, 15000);
    await bubble.click();
    await p.frame.locator('.app-pane[data-app="web"] .browser').waitFor();
  } else await openBrowser(p.frame);
  const pane = p.frame.locator('.app-pane[data-app="web"]'),
    field = pane.getByRole('combobox', { name: 'Adresse du site' });
  await field.fill('son.test');
  await field.press('Enter');
  await pane.frameLocator('iframe.browser-frame').locator('#go').click();
  return siteFrame(p);
}
/** Shots of `p`, light then dark (left light). */
export async function both(p, name) {
  await scheme(p, 'light');
  await shot(p.page, name);
  await scheme(p, 'dark');
  await shot(p.page, `${name}-dark`);
  await scheme(p, 'light');
}
/** Settings → Extension opened in `frame`: the sound's section. */
export const openSettings = async frame => {
  await frame.locator('.bar .avatar').click();
  await frame.locator('.drawer-right .tab', { hasText: 'Extension' }).click();
  return frame.locator('.drawer-right .snd-settings');
};
