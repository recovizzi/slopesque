// SPIKE (not part of any suite; real network): can the extension itself make framed sites show in the Navigateur, by
// removing X-Frame-Options / Content-Security-Policy on sub_frame responses with declarativeNetRequest session rules?
// Each site opened twice in the Navigateur — without the rule, then with it — the result and a capture of each.
//   node tests/e2e/spike/frame-bypass.mjs [mode]   mode: tab (tabIds + sub_frame, default) | initiator (+ initiatorDomains)
// SPIKE_OUT: where the captures go. Needs `pnpm build` and the dev services. The results reported were measured on the
// build before the bypass existed in the app (832b2c0); since then the app installs its own rule (removed here first)
// and opens a refused address again once.
import fs from 'node:fs';
import path from 'node:path';
import { admin, player, startServer, stopServer, until } from '../lib.mjs';

const MODE = process.argv[2] ?? 'tab';
const OUT = process.env.SPIKE_OUT ?? path.join(import.meta.dirname, 'captures');
fs.mkdirSync(OUT, { recursive: true });
const SITES = (
  process.env.SPIKE_SITES?.split(',') ?? [
    'https://www.humanite.fr/',
    'https://www.youtube.com/',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
    'https://docs.hatchet.run/v1/workers',
    'https://github.com/',
    'https://fr.wikipedia.org/wiki/Tarot',
    'https://www.lemonde.fr/',
    'https://www.google.com/',
    'https://stackoverflow.com/questions',
    'http://neverssl.com/',
    'http://http.badssl.com/',
  ]
).filter(Boolean);

await startServer();
const key = admin('rooms:create', '--name', 'Spike (e2e)').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)[0];
const A = await player('light', {
  tracking: true,
  allSites: process.env.SPIKE_ALLSITES !== '0', // 0: the host permission only for the test page (example.org)
});
const { page, frame: f } = await A.open({ w: 1000, h: 720 });
// what ends a run early: the tab crashed or closed, a page opened by the site
page.on('crash', () => console.log('EVENT page crashed'));
// SPIKE_PUSH: a second entry in the tab's history (a tab with a single one can be closed by a script)
if (process.env.SPIKE_PUSH) await page.evaluate(() => history.pushState({}, '', '/?second'));
page.on('close', () => console.log('EVENT page closed'));
A.ctx.on('close', () => console.log('EVENT context closed'));
A.ctx.on('page', p => console.log('EVENT new page', p.url()));
page.on('framenavigated', fr => fr === page.mainFrame() && console.log('EVENT top navigated', fr.url()));
const welcome = f.locator('.room-card.welcome');
await welcome.waitFor();
await welcome.getByRole('button', { name: 'Continuer avec ce code' }).click();
await f.getByRole('button', { name: 'Choisir un salon' }).click();
await f.getByRole('button', { name: '+ Ajouter' }).click();
await f.locator('[name="roomKey"]').fill(key);
await f.locator('.modal').getByRole('button', { name: 'Ajouter' }).click();
await f.locator('.room-row', { hasText: key }).getByRole('button', { name: 'Rejoindre' }).click();
await f.locator('.chat-stage .chat').waitFor();
await f
  .locator('.backdrop')
  .click({ force: true })
  .catch(() => {});
await f.locator('.app-rail').getByRole('button', { name: 'Applications', exact: true }).click();
await f.locator('.launcher').getByRole('button', { name: 'Navigateur', exact: true }).click();
const pane = f.locator('.app-pane[data-app="web"]'),
  field = pane.getByRole('combobox', { name: 'Adresse du site' });
await pane.locator('.browser').waitFor();
await f
  .getByRole('button', { name: 'Fermer le panneau' })
  .click({ timeout: 2000 })
  .catch(() => {}); // the chat beside

const extId = new URL(A.sw.url()).host;
const tabId = await A.sw.evaluate(async () => (await chrome.tabs.query({ url: 'https://example.org/*' }))[0].id);
const rule = (extra = {}) => ({
  id: 1,
  priority: 1,
  action: {
    type: 'modifyHeaders',
    responseHeaders: [
      { header: 'x-frame-options', operation: 'remove' },
      { header: 'content-security-policy', operation: 'remove' },
    ],
  },
  condition: { tabIds: [tabId], resourceTypes: ['sub_frame'], ...extra },
});
const setRules = rules =>
  A.sw.evaluate(
    async r =>
      chrome.declarativeNetRequest.updateSessionRules({
        removeRuleIds: (await chrome.declarativeNetRequest.getSessionRules()).map(x => x.id), // the app's own too
        addRules: r,
      }),
    rules,
  );
const bypass = () => setRules([rule(MODE === 'initiator' ? { initiatorDomains: [extId] } : {})]);

/** The site's frame (a child of the panel's), its state read from inside. */
async function inside() {
  const child = f.childFrames().find(c => c.url().startsWith('http'));
  if (!child) return { url: null };
  // a site busy for long (YouTube's watch page here) would hold an evaluate forever: 10 s at most
  const late = new Promise(r => setTimeout(r, 10000, { url: child.url(), error: 'no answer in 10 s' }));
  const read = child
    .evaluate(() => ({
      url: location.href,
      title: document.title,
      text: document.body?.innerText.replace(/\s+/g, ' ').trim().slice(0, 140) ?? '',
      length: document.body?.innerText.length ?? 0,
      video: !!document.querySelector('video'),
    }))
    .catch(e => ({ url: child.url(), error: String(e).slice(0, 80) }));
  return Promise.race([read, late]);
}

const results = [];
async function visit(url, label) {
  await field.fill(url);
  await field.press('Enter');
  const card = pane.locator('.browser-failure-card');
  await until(async () => (await card.count()) > 0 || ((await inside()).length ?? 0) > 200, 20000);
  await page.waitForTimeout(4000); // the site's scripts, its consent wall
  const failure = (await card.count()) ? await card.locator('h1').first().textContent() : null;
  const state = await inside();
  const name =
    `${label}-${new URL(url).host.replace(/^www\./, '')}${new URL(url).pathname.replace(/[^a-z0-9]+/gi, '-')}`
      .replace(/-+$/, '')
      .slice(0, 80);
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  const r = { url, label, failure, shown: await field.inputValue(), top: page.url(), ...state, capture: `${name}.png` };
  results.push(r);
  console.log(JSON.stringify(r));
  return r;
}

for (const url of SITES) {
  await setRules([]);
  await visit(url, 'before');
  await bypass();
  const r = await visit(url, `after-${MODE}`);
  // a video: autoplayed? then played from a click on it (a gesture), its time read
  if (r.video && /watch|embed/.test(url)) {
    const child = f.childFrames().find(c => c.url().startsWith('http'));
    const time = () =>
      Promise.race([
        child
          .evaluate(() => {
            const v = document.querySelector('video');
            return { t: v?.currentTime, paused: v?.paused, src: !!v?.currentSrc };
          })
          .catch(e => String(e).slice(0, 80)),
        new Promise(r => setTimeout(r, 10000, 'no answer in 10 s')),
      ]);
    r.autoplay = await time();
    await child
      .locator('.ytp-large-play-button, .html5-video-player, video')
      .first()
      .click({ timeout: 5000 })
      .catch(() => {});
    await page.waitForTimeout(8000);
    r.played = await time();
    await page.screenshot({ path: path.join(OUT, `${r.capture.replace('.png', '')}-played.png`) });
    console.log('video', url, JSON.stringify({ autoplay: r.autoplay, played: r.played }));
  }
  fs.appendFileSync(
    path.join(OUT, `results-${MODE}.jsonl`),
    results
      .splice(0)
      .map(x => JSON.stringify(x) + '\n')
      .join(''),
  );
}
await A.close();
await stopServer();
process.exit(0);
