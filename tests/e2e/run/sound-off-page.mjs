// A sound never put in the page (openspec add-sound-player, « Son des sites du Navigateur »; SON-005), in B's panel
// (the access to every site given): the site makes a `new Audio()`, gives it `autoplay` then its `src` and never calls
// play() nor puts it in the page (Deezer's player) — a source of the player, listed with the page's title, the player
// in after 3 s; the site pauses it: the source stays, paused, and the player's Lecture resumes it (no gesture in the
// site); the site empties it: the source leaves at once. A short one (`setAttribute('autoplay')`, no loop): a source
// while it plays, gone once it ends. Run after soundSources() (no app open); leaves no app open.
import { check, until } from '../lib.mjs';
import { closeBrowser, openBrowser } from './browser.mjs';
import { OFF_PAGE_TITLE, phaseOf, SOUND_SITE } from './sound-site.mjs';

export async function soundOffPage({ b }) {
  const f = b.frame,
    pane = f.locator('.app-pane[data-app="web"]'),
    field = pane.getByRole('combobox', { name: 'Adresse du site' }),
    site = pane.frameLocator('iframe.browser-frame'),
    player = f.getByRole('group', { name: 'Son de Slopesque' }),
    play = player.locator('.snd-play');
  const speaking = async () =>
    (await f.locator('.app-rail').getByRole('button', { name: 'Navigateur, joue du son', exact: true }).count()) === 1;
  /** No source left (the player's Play disabled: nothing listed), the bubble without its speaker. */
  const none = () => until(async () => (await play.isDisabled()) && !(await speaking()), 5000);
  /** The site's own media, read in its page: [paused, in the page, how many media in the page]. */
  const page = () => b.page.frames().find(x => x.url().startsWith(`${SOUND_SITE}/hors-page`));
  const media = name =>
    page()?.evaluate(
      k => [window[k]?.paused, window[k]?.isConnected, document.querySelectorAll('audio, video').length],
      name,
    );

  await openBrowser(f);
  await field.fill(`${SOUND_SITE.replace('https://', '')}/hors-page`);
  await field.press('Enter');
  await site.locator('#go').click();
  // a protected title may play in the Navigateur: its frame and the panel's delegate encrypted-media (ClearKey here:
  // Playwright's Chromium has no Widevine; without the delegation, a SecurityError)
  const keys = await page()?.evaluate(() =>
    navigator
      .requestMediaKeySystemAccess('org.w3.clearkey', [
        { initDataTypes: ['webm'], audioCapabilities: [{ contentType: 'audio/webm; codecs="opus"' }] },
      ])
      .then(
        () => 'granted',
        e => e.name,
      ),
  );
  check(keys === 'granted', `the Navigateur: encrypted media allowed in the site's frame (key system: ${keys})`);
  check(
    (await until(async () => (await media('__a'))?.join() === 'false,false,0', 8000)) &&
      (await until(speaking, 8000)) &&
      (await until(async () => (await phaseOf(f)) === 'player', 12000)),
    'off the page: a new Audio() with autoplay, never in the page nor played: a source, the player in after 3 s',
  );
  await play.hover();
  const menu = f.getByRole('dialog', { name: 'Ce qui joue' });
  check(
    (await until(async () => (await menu.count()) === 1)) &&
      (await menu.locator('.snd-src b').textContent()) === OFF_PAGE_TITLE &&
      (await menu.locator('.snd-src small').textContent()) === 'Navigateur · son.test',
    'off the page: listed in « Ce qui joue » with the page’s title and « Navigateur · son.test »',
  );
  await field.hover();

  await site.locator('#pause').click();
  check(
    (await until(async () => (await media('__a'))?.[0] === true)) &&
      (await until(async () => (await play.getAttribute('aria-label')) === 'Reprendre')) &&
      !(await play.isDisabled()),
    'off the page: the site pauses it, the source stays (paused), Reprendre',
  );
  await play.click();
  check(
    (await until(async () => (await media('__a'))?.[0] === false)) && (await until(speaking)),
    'off the page: the player’s Lecture resumes the media the site paused',
  );

  await site.locator('#empty').click();
  check(await none(), 'off the page: the site empties it: the source leaves at once');

  await site.locator('#short').click();
  const short = await until(speaking, 8000);
  check(
    short && (await until(async () => (await media('__s'))?.[0] === true, 8000)) && (await none()),
    'off the page: a short sound (setAttribute autoplay) is a source while it plays, gone once it ends',
  );
  await closeBrowser(f);
}
