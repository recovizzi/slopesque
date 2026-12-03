// The Navigateur's source leaves with its page (openspec add-sound-player, « Sources de son »; SON-004): in a second
// panel of B (the access to every site given; its usual panel, in another tab, hears the same frames and lets them
// go), the tone playing in the Navigateur — the site goes to another page without a reload (its media unloaded, as
// YouTube does): the source leaves at once, the player waits its 20 s (its line); the site removes its media: no
// « fini » left behind; a link to another page; the Navigateur closed; the panel closed while it plays: hidden, the same
// source when opened again (keep-panel-alive); the Navigateur then the panel closed: opened again, no source, no player.
// Run after sound() (no app open); the second panel closed after, B's usual one in front again, no app open.
import { check, until } from '../lib.mjs';
import { closeBrowser, openBrowser } from './browser.mjs';
import { phaseOf, SOUND_SITE } from './sound-site.mjs';

const PANEL = 'app/index.html?embed';

/** The panel of B's active tab `page` opened again: its frame — never `gone` (a frame removed may stay listed by
 *  Playwright a while). */
async function reopen(B, page, gone = null) {
  await B.sw.evaluate(async () => {
    const [t] = await chrome.tabs.query({ active: true, url: 'https://example.org/*' });
    await chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['panel.js'] });
  });
  let frame = null;
  await until(async () => !!(frame = page.frames().find(x => x.url().includes(PANEL) && x !== gone)), 10000);
  if (!frame) throw new Error('the panel did not open again');
  await frame.waitForSelector('#app header');
  await page.waitForTimeout(800); // headless Chromium drops clicks sent to a just-created extension frame
  return frame;
}

export async function soundSources({ B, b }) {
  const other = await B.open();
  await other.frame.locator('.chat-stage .chat').waitFor({ timeout: 15000 });
  const f = other.frame,
    pane = f.locator('.app-pane[data-app="web"]'),
    field = pane.getByRole('combobox', { name: 'Adresse du site' }),
    site = pane.frameLocator('iframe.browser-frame'),
    play = f.getByRole('group', { name: 'Son de Slopesque' }).locator('.snd-play');
  const speaking = async (frame = f) =>
    (await frame.locator('.app-rail').getByRole('button', { name: 'Navigateur, joue du son', exact: true }).count()) ===
    1;
  /** The tone of the test page with the ways to leave it, playing (a new frame each time), the player shown. */
  const playing = async () => {
    await field.fill(`${SOUND_SITE.replace('https://', '')}/quitter`);
    await field.press('Enter');
    await site.locator('#go').click();
    return (
      (await until(speaking, 8000)) &&
      (await until(async () => (await phaseOf(f)) === 'player', 12000)) &&
      !(await play.isDisabled())
    );
  };
  /** No source left (the player's Play disabled: nothing listed), the bubble without its speaker. */
  const none = () => until(async () => (await play.isDisabled()) && !(await speaking()), 5000);

  await openBrowser(f);
  check(await playing(), 'sources: the tone plays in the Navigateur, listed by the player');
  await site.locator('#spa').click();
  check(
    (await none()) && (await phaseOf(f)) === 'player' && (await f.locator('.snd-player .snd-idle').count()) === 1,
    'sources: another page without a reload (its media unloaded): the source leaves at once; the player waits its 20 s',
  );

  check(await playing(), 'sources: a new page plays again');
  await site.locator('#drop').click();
  check(await none(), 'sources: the site removes its media: the source leaves (no « fini » left behind)');

  check(await playing(), 'sources: plays again');
  await site.locator('#next').click();
  check(
    (await until(async () => other.page.frames().some(x => x.url() === `${SOUND_SITE}/autre`), 8000)) && (await none()),
    'sources: a link to another page: the source leaves with the page',
  );

  check(await playing(), 'sources: plays again, then the Navigateur closed');
  await closeBrowser(f);
  check(await none(), 'sources: the Navigateur closed while it plays: its source leaves at once, the player stays');
  await openBrowser(f);

  // closed while it plays: hidden, kept alive by the sound (keep-panel-alive), the same source when shown again; the
  // Navigateur closed then the panel closed: unloaded, and opened again with no source from before
  check(await playing(), 'sources: plays again, then the panel closed');
  const close = frame => frame.locator('#app header').getByRole('button', { name: 'Fermer', exact: true }).click();
  const framed = () => other.page.frames().some(x => x.url().includes(PANEL));
  await close(f);
  check(
    await until(
      async () =>
        framed() && (await other.page.evaluate(() => !document.querySelector('slp-panel')?.checkVisibility())),
    ),
    'sources: the panel closed while it plays: hidden, not unloaded',
  );
  const same = await reopen(B, other.page);
  check(
    same === f && (await until(() => speaking(f), 4000)) && (await phaseOf(f)) === 'player',
    'sources: opened again: the same panel, its source still playing, the player there',
  );
  await closeBrowser(f);
  await close(f);
  check(await until(async () => !framed()), 'sources: the Navigateur closed, then the panel: unloaded');
  const g = await reopen(B, other.page, f);
  check(
    !(await until(() => speaking(g), 4000)) &&
      (await phaseOf(g)) === 'title' &&
      (await g.getByRole('group', { name: 'Son de Slopesque' }).count()) === 0,
    'sources: the panel opened again: no source from before, no player',
  );
  // the Navigateur kept on the device (opened again with the panel): closed, as B's next steps expect
  const kept = g.locator('.app-rail').getByRole('button', { name: 'Fermer Navigateur' });
  if (await until(async () => (await kept.count()) === 1, 3000)) await closeBrowser(g);
  await other.page.close();
  await b.page.bringToFront();
}
