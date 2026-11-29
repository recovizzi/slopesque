// The badge on the extension's icon (openspec add-unread-badge, « Bulle de l'icône »): A's panel open writes what it
// saw; closed, B writes 2 messages and the service worker's alarm (fired at once here: an unpacked extension's alarms
// have no 30 s floor) asks the server: the badge reads « 2 », red. Reopening the panel clears it. « Désactivées »
// (chosen in the panel): no badge for a new message; « Complètes » again (the same setting in the device's storage):
// the count is asked at once. Run after unread() (B hosts, the Chat activity, A's panel open at 780 px).
import { check, until } from '../lib.mjs';
import { say } from './helpers.mjs';

export async function iconBadge({ A, a, b, key }) {
  const badge = () => A.sw.evaluate(() => chrome.action.getBadgeText({}));
  const colour = () => A.sw.evaluate(() => chrome.action.getBadgeBackgroundColor({}));
  const seen = () => A.sw.evaluate(async () => (await chrome.storage.local.get('slp-seen'))['slp-seen'] ?? null);
  // the alarm fired now (a one-off alarm of the same name: the service worker makes its periodic one again after it)
  const wake = () => A.sw.evaluate(() => chrome.alarms.create('slp-unread', { when: Date.now() }));
  /** The badge reads `text`; the alarm fired again every 5 s meanwhile (the server keeps an answer 20 s, and counts
   *  10 questions a minute per account). */
  const shows = async (text, ms = 30000) => {
    let woke = 0;
    return until(async () => {
      if ((await badge()) === text) return true;
      if (Date.now() - woke > 5000) {
        woke = Date.now();
        await wake();
      }
      return false;
    }, ms);
  };
  const panelShown = () => a.page.evaluate(() => !!document.querySelector('slp-panel'));
  const closePanel = async () => {
    await a.frame.locator('.bar').getByRole('button', { name: 'Fermer', exact: true }).click();
    check(await until(async () => !(await panelShown())), 'icon badge: A closes the panel');
  };
  const sent = async text => {
    await say(b.frame, text);
    await until(async () => (await b.frame.locator('.msg', { hasText: text }).count()) === 1, 8000);
  };

  const before = await seen();
  check(before?.room === key && before.id > 0, 'icon badge: the open panel wrote the last message it showed');
  check((await badge()) === '', 'icon badge: the panel open, no badge');

  await closePanel();
  await sent('Tu as fermé le panneau ?');
  await sent('Deux messages pendant ton absence');
  check(await shows('2'), 'icon badge: panel closed, B writes 2 messages: the icon reads « 2 »');
  const [r, g, bl] = await colour();
  check(r > 200 && g < 80 && bl < 80, `icon badge: red (rgb ${r}, ${g}, ${bl})`);

  await reopen({ A, a });
  check(await until(async () => (await badge()) === '', 8000), 'icon badge: reopening the panel clears it');
  check(
    await until(async () => (await seen())?.id > before.id),
    'icon badge: the panel wrote the messages it showed as seen',
  );

  // « Désactivées », chosen in the panel (the Extension tab), read by the service worker
  await a.frame.locator('.bar .avatar').click();
  await a.frame.locator('.drawer-right .tab', { hasText: 'Extension' }).click();
  await a.frame.locator('.drawer-right').getByLabel('Notifications').selectOption('off');
  await a.frame.locator('.drawer-right [aria-label="Fermer"]').click();
  await closePanel();
  await sent('Celui-là ne se voit pas');
  await wake();
  await a.page.waitForTimeout(1500); // the alarm handled (no question to the server: the setting shows nothing)
  check((await badge()) === '', '« Désactivées »: no badge on the icon for a new message');
  // « Complètes » again (the device's setting, as the panel writes it): counted at once, without waiting for the alarm
  await A.sw.evaluate(async () => {
    const d = (await chrome.storage.local.get('slp-device'))['slp-device'];
    await chrome.storage.local.set({ 'slp-device': { ...d, notify: 'all' } });
  });
  check(await shows('1'), '« Complètes » again: the icon reads « 1 »');
  await reopen({ A, a });
  check(await until(async () => (await badge()) === '', 8000), 'icon badge: reopened, cleared again');
}

/** A's panel opened again in its tab (780 px, as A's other steps expect it); `a.frame` is the new one, its room shown. */
async function reopen({ A, a }) {
  await a.page.bringToFront();
  await A.sw.evaluate(async url => {
    await chrome.storage.local.set({ panelSize: { w: 780, h: 620 } });
    const [t] = await chrome.tabs.query({ active: true, url });
    await chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['panel.js'] });
  }, a.page.url());
  let frame = null;
  await until(async () => !!(frame = a.page.frames().find(f => f.url().includes('app/index.html?embed'))), 10000);
  if (!frame) throw new Error('the panel did not open again');
  await frame.waitForSelector('#app header');
  await a.page.waitForTimeout(800); // headless Chromium drops clicks sent to a just-created extension frame
  a.frame = frame;
  check(
    await until(async () => (await frame.locator('.msg', { hasText: 'Deux messages pendant' }).count()) > 0, 15000),
    'icon badge: the panel open again, in its room',
  );
}
