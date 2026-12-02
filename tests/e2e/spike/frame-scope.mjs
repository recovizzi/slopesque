// SPIKE (real network): how narrow can the declarativeNetRequest rule of frame-bypass.mjs be? Measured in the panel's
// tab, the Navigateur open:
//   1. initiatorDomains [the extension's id]: the first load (the frame's src set by the panel) matched?
//   2. a link clicked inside a site to a site refusing frames (its initiator: the first site), per rule;
//   3. an iframe of the host page itself (not ours) to a refusing site, per rule: the residual exposure;
//   4. a response fulfilled by Playwright (ctx.route): does the rule apply (for the e2e suite)?
//   5. http under https: upgradeScheme on sub_frame.
import { admin, player, startServer, stopServer, until } from '../lib.mjs';

const REFUSER = 'https://www.humanite.fr/';
await startServer();
const key = admin('rooms:create', '--name', 'Spike scope').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)[0];
const A = await player('light', {
  tracking: true,
  allSites: true,
});
// a framable site whose link leads to a refusing one
await A.ctx.route('https://hop.test/**', r =>
  r.fulfill({ contentType: 'text/html', body: `<a id="go" href="${REFUSER}">vers un site qui refuse</a>` }),
);
const { page, frame: f } = await A.open({ w: 1000, h: 720 });
const welcome = f.locator('.room-card.welcome');
await welcome.waitFor();
await welcome.getByRole('button', { name: 'Continuer avec ce code' }).click();
await f.getByRole('button', { name: 'Choisir un salon' }).click();
await f.getByRole('button', { name: '+ Ajouter' }).click();
await f.locator('[name="roomKey"]').fill(key);
await f.locator('.modal').getByRole('button', { name: 'Ajouter' }).click();
await f.locator('.room-row', { hasText: key }).getByRole('button', { name: 'Rejoindre' }).click();
await f.locator('.chat-stage .chat').waitFor();
await f.locator('.app-rail').getByRole('button', { name: 'Applications', exact: true }).click();
await f.locator('.launcher').getByRole('button', { name: 'Navigateur', exact: true }).click();
const pane = f.locator('.app-pane[data-app="web"]'),
  field = pane.getByRole('combobox', { name: 'Adresse du site' }),
  card = pane.locator('.browser-failure-card');
await pane.locator('.browser').waitFor();

const extId = new URL(A.sw.url()).host;
const tabId = await A.sw.evaluate(async () => (await chrome.tabs.query({ url: 'https://example.org/*' }))[0].id);
const strip = {
  type: 'modifyHeaders',
  responseHeaders: [
    { header: 'x-frame-options', operation: 'remove' },
    { header: 'content-security-policy', operation: 'remove' },
  ],
};
const RULES = {
  none: [],
  tab: [{ id: 1, action: strip, condition: { tabIds: [tabId], resourceTypes: ['sub_frame'] } }],
  initiator: [
    { id: 1, action: strip, condition: { tabIds: [tabId], resourceTypes: ['sub_frame'], initiatorDomains: [extId] } },
  ],
  initiatorAndSite: [
    {
      id: 1,
      action: strip,
      condition: { tabIds: [tabId], resourceTypes: ['sub_frame'], initiatorDomains: [extId, 'hop.test'] },
    },
  ],
};
const set = name =>
  A.sw.evaluate(
    async r =>
      chrome.declarativeNetRequest.updateSessionRules({
        removeRuleIds: (await chrome.declarativeNetRequest.getSessionRules()).map(x => x.id), // the app's own too
        addRules: r,
      }),
    RULES[name],
  );
const go = async url => {
  await field.fill(url);
  await field.press('Enter');
};
/** The site's frame shows a real page (its text read from inside: an error page can't be read). */
const siteShown = async () => {
  const child = f.childFrames().find(c => c.url().startsWith('http'));
  return !!child && (await child.evaluate(() => document.body.innerText.length > 300).catch(() => false));
};
const outcome = async () => {
  await until(async () => (await card.count()) > 0 || (await siteShown()), 15000);
  return (await card.count()) ? `card: ${await card.locator('h1').textContent()}` : (await siteShown()) ? 'shown' : '?';
};
const log = (what, rule, r) => console.log(`${what.padEnd(46)} rule=${rule.padEnd(16)} → ${r}`);

for (const rule of (process.env.SCOPE_RULES ?? 'none,tab,initiator,initiatorAndSite').split(',')) {
  await set(rule);
  // 1. the first load
  await go(REFUSER);
  log('1. first load (src set by the panel)', rule, await outcome());
  // 2. a link inside a site
  await go('https://hop.test/');
  await until(async () => !!f.childFrames().find(c => c.url().startsWith('https://hop.test')), 8000);
  await f
    .childFrames()
    .find(c => c.url().startsWith('https://hop.test'))
    ?.evaluate(() => document.getElementById('go').click())
    .catch(e => console.log('click', String(e).slice(0, 80)));
  log('2. link clicked inside hop.test → refuser', rule, await outcome());
  // 3. the host page's own iframe
  const shown = await page.evaluate(
    url =>
      new Promise(resolve => {
        const old = document.getElementById('host-frame');
        old?.remove();
        const i = Object.assign(document.createElement('iframe'), { id: 'host-frame', src: url });
        i.style.cssText = 'width:300px;height:200px';
        document.body.prepend(i);
        setTimeout(() => {
          try {
            resolve(`same-origin? ${!!i.contentDocument}`);
          } catch {
            resolve('?');
          }
        }, 8000);
      }),
    REFUSER,
  );
  const hostChild = page.frames().find(fr => fr.parentFrame() === page.mainFrame() && fr.url().includes('humanite'));
  const hostShown = hostChild
    ? await hostChild.evaluate(() => document.body.innerText.length > 300).catch(() => false)
    : false;
  log("3. the host page's own iframe → refuser", rule, hostShown ? 'shown (EXPOSED)' : `not shown ${shown}`);
  // 4. Playwright-fulfilled X-Frame-Options (refuse.test, lib.mjs)
  await go('https://refuse.test/');
  log('4. refuse.test (fulfilled by Playwright)', rule, await outcome());
}

// 5. http under https: upgradeScheme on sub_frame
for (const [site, upgrade] of ['neverssl.com', 'http.badssl.com', 'example.com'].flatMap(s => [
  [s, false],
  [s, true],
])) {
  await f.evaluate(() => document.querySelectorAll('body > iframe').forEach(i => i.remove()));
  await A.sw.evaluate(
    ([tabId, d, upgrade]) =>
      chrome.declarativeNetRequest.updateSessionRules({
        removeRuleIds: [1, 2],
        addRules: !upgrade
          ? []
          : [
              {
                id: 2,
                action: { type: 'upgradeScheme' },
                condition: { tabIds: [tabId], resourceTypes: ['sub_frame'], requestDomains: [d] },
              },
            ],
      }),
    [tabId, site, upgrade],
  );
  // the app says « mixed » before framing an http address under https: the frame made here, in the panel's page
  const r = await f.evaluate(
    url =>
      new Promise(resolve => {
        const i = Object.assign(document.createElement('iframe'), { src: url });
        i.style.cssText = 'position:fixed;left:0;top:0;width:500px;height:400px;z-index:99;background:#fff';
        document.body.append(i);
        setTimeout(() => resolve('made'), 8000);
      }),
    `http://${site}/`,
  );
  const child = f.childFrames().find(c => c.url().includes(site));
  const text = child
    ? await child.evaluate(() => document.body.innerText.length).catch(e => String(e).slice(0, 60))
    : '-';
  log(`5. http://${site}/`, upgrade ? 'upgradeScheme' : 'none', `${r} (frame ${child?.url() ?? '-'}, text ${text})`);
  await page.screenshot({ path: `${process.env.SPIKE_OUT ?? '.'}/http-${upgrade ? 'upgrade' : 'none'}-${site}.png` });
}
await A.close();
await stopServer();
process.exit(0);
