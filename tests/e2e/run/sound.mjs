// The extension's sound (openspec add-sound-player), on a test site with a looping tone (sound-site.mjs, no network)
// opened in the Navigateur. B, the access to every site given: the hook in the site; after 3 s of sound the title
// leaves, THEN the player comes in (the bubble's speaker meanwhile); switching to the Salon doesn't pause; « Ce qui
// joue » (its row, its pause and play); the volume's gauge by the wheel and the keyboard — the site reads back its
// 80 %, the media really plays at 80 % × master²; muted: the value in red, the media silent; a volume change unmutes; M;
// the settings' section (its gauge, « Afficher le lecteur » taking the player away and back); 360 px (sound-narrow.mjs);
// the pill's pause and play, its 20 s line, the player gone 20 s after the pause. A, without the access: the site
// untouched, its tone plays with no player, the settings say the access is missing. Light and dark. Run after
// browser() (no app open, B dark); leaves no app open, B dark.
import { check, shot, until } from '../lib.mjs';
import { closeBrowser } from './browser.mjs';
import { scheme } from './helpers.mjs';
import { soundNarrow } from './sound-narrow.mjs';
import {
  both,
  danger,
  hooked,
  near,
  openSettings,
  phaseOf,
  phases,
  playSite,
  serveSoundSite,
  TITLE,
  tone,
  watchSlot,
} from './sound-site.mjs';

export async function sound({ A, B, a, b }) {
  await serveSoundSite(A);
  await serveSoundSite(B);
  await scheme(b, 'light');
  const f = b.frame,
    g = a.frame,
    rail = f.locator('.app-rail');
  // the pointer out of the player, still in the panel (leaving the panel's frame for the page sends it nothing)
  const away = () => f.locator('.app-pane[data-app="web"]').getByRole('combobox', { name: 'Adresse du site' }).hover();

  // A, without the access to every site: nothing in the site, the tone plays, no player (checked again below)
  await watchSlot(g);
  const siteA = await playSite(a);
  check(
    (await until(async () => (await tone(A, siteA)).paused === false, 8000)) && !(await hooked(siteA)),
    'sound without the access to every site: the tone plays, the site untouched (no hook)',
  );

  // B: the player after 3 s of sound, the title leaving first
  await watchSlot(f);
  const site = await playSite(b),
    start = Date.now();
  check(await hooked(site), 'sound with the access to every site: the hook is in the site');
  check(
    await until(
      async () => (await rail.getByRole('button', { name: 'Navigateur, joue du son', exact: true }).count()) === 1,
      8000,
    ),
    'sound: the Navigateur bubble shows its speaker while it plays',
  );
  check(await until(async () => (await phaseOf(f)) === 'player', 10000), 'sound: the player comes in the header');
  const seen = await phases(f),
    at = k => seen.findIndex(([, p]) => p === k);
  check(
    seen[0]?.[0] - start >= 2950 && at('title-out') === 0 && at('player-in') > 0 && at('player') > at('player-in'),
    `sound: after 3 s of sound (${seen[0]?.[0] - start} ms), the title leaves THEN the player comes (${seen.map(([, p]) => p).join(' → ')})`,
  );
  const player = f.getByRole('group', { name: 'Son de Slopesque' });
  check(
    (await player.getByRole('button', { name: 'Mettre en pause', exact: true }).count()) === 1 &&
      (await f.locator('.snd-player .equalizer.is-on').count()) === 1 &&
      (await f.locator('.snd-slot-title').getAttribute('aria-hidden')) === 'true',
    'sound: the pill (bars moving, Mettre en pause, the speaker), the title hidden from assistive tech',
  );
  await away(); // no tooltip in the shots
  await both(b, '52a-sound-player');

  // the Salon shown: the site keeps playing
  await rail.getByRole('button', { name: 'Salon', exact: true }).click();
  check(
    await until(async () => (await tone(B, site)).paused === false && (await phaseOf(f)) === 'player'),
    'sound: the Salon shown, the site keeps playing, the player stays',
  );
  await rail.getByRole('button', { name: /^Navigateur/ }).click();

  // « Ce qui joue »: hovering Play/Pause
  await player.locator('.snd-play').hover();
  const menu = f.getByRole('dialog', { name: 'Ce qui joue' });
  check(
    (await until(async () => (await menu.count()) === 1)) &&
      (await menu.locator('.snd-src b').textContent()) === TITLE &&
      (await menu.locator('.snd-src small').textContent()) === 'Navigateur · son.test',
    'Ce qui joue: its row, the page title and « Navigateur · son.test »',
  );
  await both(b, '52b-sound-menu');
  await menu.getByRole('button', { name: `Mettre en pause : ${TITLE}` }).click();
  check(
    (await until(async () => (await tone(B, site)).paused === true)) &&
      (await until(async () => (await menu.locator('.snd-src small').textContent()).endsWith(' · en pause'))),
    'Ce qui joue: its pause stops the media, the row says « en pause »',
  );
  await menu.getByRole('button', { name: `Reprendre : ${TITLE}` }).click();
  check(
    await until(async () => (await tone(B, site)).paused === false),
    'Ce qui joue: its play resumes the media (no gesture in the site: autoplay delegated)',
  );
  await away();
  check(await until(async () => (await menu.count()) === 0), 'Ce qui joue: closed once the pointer leaves');

  // the volume: the gauge under the speaker, the wheel; the site reads its 80 %, the media plays at 80 % × master²
  check(near((await tone(B, site)).real, 0.8), 'volume 100: the media at the site’s 80 %');
  await player.locator('.snd-mute').hover();
  const gauge = player.getByRole('slider', { name: 'Volume de Slopesque' });
  await gauge.waitFor();
  const box = await gauge.boundingBox();
  await b.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  // notch by notch down to 70: each one a step of 5 (headless Chromium may drop the very first wheel event)
  const steps = [];
  for (let k = 0; k < 10 && (await gauge.getAttribute('aria-valuenow')) !== '70'; k++) {
    const before = Number(await gauge.getAttribute('aria-valuenow'));
    await b.page.mouse.wheel(0, 100);
    await until(async () => Number(await gauge.getAttribute('aria-valuenow', { timeout: 1000 })) !== before, 1500);
    steps.push(before - Number(await gauge.getAttribute('aria-valuenow')));
  }
  const v70 = await until(async () => {
    const t = await tone(B, site);
    return t.volume === 0.8 && near(t.real, 0.8 * 0.49);
  });
  check(
    (await gauge.getAttribute('aria-valuenow')) === '70' &&
      steps.every(d => d === 5 || d === 0) &&
      steps.filter(d => d === 0).length <= 1 &&
      (await gauge.locator('.volume-gauge-value').textContent()) === '70' &&
      v70,
    `volume: the wheel down, a step of 5 a notch (${steps.join(', ')}), 70; the site reads 0.8, the media at 0.8 × 0.7²`,
  );
  await both(b, '52c-sound-gauge');
  await gauge.press('ArrowUp');
  check((await gauge.getAttribute('aria-valuenow')) === '75', 'volume: ↑ on the gauge, 75');
  await gauge.press('ArrowDown');

  // muted: the value in red (no word), the media silent, the site still reading its own volume
  await player.getByRole('button', { name: 'Couper le son de Slopesque (M)' }).click();
  const red = await danger(f);
  const value = gauge.locator('.volume-gauge-value');
  check(
    (await until(async () => (await tone(B, site)).real === 0)) &&
      (await tone(B, site)).volume === 0.8 &&
      (await value.evaluate(e => getComputedStyle(e).color)) === red &&
      (await value.textContent()) === '70' &&
      (await player.getByRole('button', { name: 'Rétablir le son de Slopesque (M)' }).getAttribute('aria-pressed')) ===
        'true',
    `muted: the media silent (the site still reads 0.8), the value « 70 » in red (${red}), the speaker pressed`,
  );
  await b.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await both(b, '52d-sound-muted');
  await b.page.mouse.wheel(0, -100);
  if (!(await until(async () => (await gauge.getAttribute('aria-valuenow', { timeout: 1000 })) === '75', 1500)))
    await b.page.mouse.wheel(0, -100); // the first wheel event after a move, dropped (as above)
  check(
    (await until(async () => near((await tone(B, site)).real, 0.8 * 0.75 * 0.75))) &&
      (await gauge.getAttribute('aria-valuenow')) === '75' &&
      (await value.evaluate(e => getComputedStyle(e).color)) !== red,
    'muted: a notch of the wheel up unmutes, at 75',
  );
  await player.locator('.snd-mute').focus();
  await b.page.keyboard.press('m');
  const mutedByKey = await until(async () => (await tone(B, site)).real === 0);
  await b.page.keyboard.press('m');
  check(
    mutedByKey && (await until(async () => (await tone(B, site)).real > 0)),
    'M in the player mutes, M again unmutes',
  );
  await away();

  // the settings' section: the access given, its gauge, « Afficher le lecteur dans l’en-tête »
  const section = await openSettings(f);
  const flat = section.getByRole('slider', { name: 'Volume de Slopesque' });
  check(
    (await section.getByText('Accès aux sites accordé').count()) === 1 &&
      (await flat.getAttribute('aria-valuenow')) === '75' &&
      (await flat.locator('.volume-gauge-value').textContent()) === '75 %' &&
      (await section.getByLabel('Afficher le lecteur dans l’en-tête').isChecked()) &&
      (await section.getByLabel('Effets sonores des jeux (bientôt)').isDisabled()),
    'settings: « Son de Slopesque » — the volume (75 %), the player shown, the access given, the effects greyed',
  );
  await flat.press('End');
  check(
    await until(async () => near((await tone(B, site)).real, 0.8)),
    'settings: the flat gauge sets the volume too (Fin: 100)',
  );
  await section.scrollIntoViewIfNeeded();
  await both(b, '52e-sound-settings');
  await section.getByLabel('Afficher le lecteur dans l’en-tête').uncheck();
  check(await until(async () => (await phaseOf(f)) === 'title'), 'settings: the player not shown, the title back');
  await section.getByLabel('Afficher le lecteur dans l’en-tête').check();
  check(await until(async () => (await phaseOf(f)) === 'player'), 'settings: shown again, the player back');
  await f.locator('.drawer-right [aria-label="Fermer"]').click();

  await soundNarrow({ B, b });

  // the pill's pause: the 20 s line, Reprendre; paused again, the player leaves 20 s later
  const play = player.locator('.snd-play');
  await play.click();
  let state = null;
  check(
    await until(async () => {
      state = [
        (await tone(B, site)).paused,
        await play.getAttribute('aria-label'),
        await f.locator('.snd-player .snd-idle').count(),
      ];
      return state.join() === 'true,Reprendre,1';
    }),
    `player: its pause stops the media, Reprendre; the 20 s line under the pill (${state})`,
  );
  await away();
  await both(b, '52f-sound-leaving');
  await play.click();
  check(
    (await until(async () => (await tone(B, site)).paused === false)) &&
      (await until(async () => (await f.locator('.snd-player .snd-idle').count()) === 0)),
    'player: Reprendre resumes the media, the line gone',
  );
  await play.click();
  const paused = Date.now();
  await away();
  check(
    await until(async () => (await rail.getByRole('button', { name: 'Navigateur', exact: true }).count()) === 1),
    'sound: paused, the bubble without its speaker',
  );

  // meanwhile, A: still no player, no speaker on its bubble; its settings say the access is missing
  check(
    (await tone(A, siteA)).paused === false &&
      (await phaseOf(g)) === 'title' &&
      (await phases(g)).length === 0 &&
      (await g.locator('.app-rail .app-sound').count()) === 0,
    'sound without the access: its tone plays on, never a player nor a speaker on the bubble',
  );
  const sectionA = await openSettings(g);
  check(
    (await sectionA.getByText('Accès aux sites non accordé').count()) === 1 &&
      (await sectionA.getByRole('button', { name: 'Autoriser l’accès aux sites' }).count()) === 1,
    'settings without the access: « Accès aux sites non accordé », « Autoriser l’accès aux sites »',
  );
  await sectionA.scrollIntoViewIfNeeded();
  await shot(a.page, '52g-sound-settings-no-access');
  await g.locator('.drawer-right [aria-label="Fermer"]').click();
  await closeBrowser(g);

  check(await until(async () => (await phaseOf(f)) === 'title', 30000), 'player: gone after the pause');
  const out = (await phases(f)).find(([t, p]) => t > paused && p === 'player-out');
  check(
    !!out && out[0] - paused >= 19500,
    `player: it leaves 20 s after the pause (${out ? out[0] - paused : '?'} ms), the title back`,
  );
  await closeBrowser(f);
  await scheme(b, 'dark');
}
