// SPIKE (real network): the cookies of a site shown in the Navigateur through the bypass (frame-bypass.mjs). A consent
// banner accepted, then the site opened again (in the frame, then in a tab of its own): is the choice remembered?
// What the frame sees: document.cookie, storage access.
import { admin, player, startServer, stopServer, until } from '../lib.mjs';

const SITE = process.env.SPIKE_SITE ?? 'https://www.lemonde.fr/',
  ACCEPT = process.env.SPIKE_ACCEPT ?? 'Accepter et continuer';
await startServer();
const key = admin('rooms:create', '--name', 'Spike cookies').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)[0];
const A = await player('light', {
  tracking: true,
  allSites: true,
});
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
  field = pane.getByRole('combobox', { name: 'Adresse du site' });
await pane.locator('.browser').waitFor();
const extId = new URL(A.sw.url()).host;
const tabId = await A.sw.evaluate(async () => (await chrome.tabs.query({ url: 'https://example.org/*' }))[0].id);
await A.sw.evaluate(
  ([tabId, extId]) =>
    chrome.declarativeNetRequest.updateSessionRules({
      removeRuleIds: [1],
      addRules: [
        {
          id: 1,
          action: {
            type: 'modifyHeaders',
            responseHeaders: [
              { header: 'x-frame-options', operation: 'remove' },
              { header: 'content-security-policy', operation: 'remove' },
            ],
          },
          condition: { tabIds: [tabId], resourceTypes: ['sub_frame'], initiatorDomains: [extId] },
        },
      ],
    }),
  [tabId, extId],
);
const site = () => f.childFrames().find(c => c.url().startsWith('http'));
const banner = async () =>
  (await site()
    ?.getByRole('button', { name: ACCEPT })
    .count()
    .catch(() => -1)) ?? -1;
const open = async () => {
  await field.fill(SITE);
  await field.press('Enter');
  await until(
    async () =>
      (await site()
        ?.evaluate(() => document.readyState === 'complete')
        .catch(() => false)) ?? false,
    20000,
  );
  await page.waitForTimeout(5000);
};
await open();
console.log('1st opening: consent button shown', await banner());
console.log(
  'frame sees',
  JSON.stringify(
    await site()?.evaluate(async () => ({
      cookies: document.cookie.split(';').filter(Boolean).length,
      storageAccess: await document.hasStorageAccess?.().catch(() => 'error'),
      localStorage: (() => {
        try {
          localStorage.setItem('spike', '1');
          return 'writable';
        } catch (e) {
          return String(e).slice(0, 60);
        }
      })(),
    })),
  ),
);
await site()
  ?.getByRole('button', { name: ACCEPT })
  .evaluate(e => e.click())
  .catch(e => console.log('accept', String(e).slice(0, 80)));
console.log('after the click: consent button shown', await banner());
await page.waitForTimeout(2000);
await open();
console.log('2nd opening in the frame: consent button shown', await banner());
const own = await A.ctx.newPage();
await own.goto(SITE);
await own.waitForTimeout(5000);
console.log(
  'the site in a tab of its own: consent button shown',
  await own
    .getByRole('button', { name: ACCEPT })
    .count()
    .catch(() => -1),
);
await A.close();
await stopServer();
process.exit(0);
