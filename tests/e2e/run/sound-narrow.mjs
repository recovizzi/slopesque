// The sound's player at 360 px (openspec add-sound-player): B's second panel, 360 px wide, its Navigateur on the test
// site playing: the player comes in the header and stays whole inside it, « Ce qui joue » and the volume's gauge inside
// the panel. Light and dark. The small panel closed after (B's usual one in front again, its app still open).
import { check, until } from '../lib.mjs';
import { inside, overflows } from './helpers.mjs';
import { both, phaseOf, playSite } from './sound-site.mjs';

export async function soundNarrow({ B, b }) {
  const small = await B.open({ w: 360, h: 620 }),
    s = small.frame;
  check((await s.evaluate(() => innerWidth)) === 360, 'sound, 360 px: a second panel, 360 px wide');
  await playSite(small, { kept: true });
  check(await until(async () => (await phaseOf(s)) === 'player', 12000), 'sound, 360 px: the player comes in');
  const player = s.getByRole('group', { name: 'Son de Slopesque' });
  const over = await overflows(s, 'header');
  // the open apps keep their room: the Navigateur's bubble whole in its strip (the pill without its bars)
  const whole = await s.locator('.app-open-scroll').evaluate(strip => {
    const r = strip.getBoundingClientRect(),
      b = strip.querySelector('.app-bubble').getBoundingClientRect();
    return b.left >= r.left - 0.5 && b.right <= r.right + 0.5;
  });
  check(
    whole && (await s.locator('.snd-player .equalizer').evaluate(e => getComputedStyle(e).display)) === 'none',
    'sound, 360 px: the pill without its bars, the Navigateur bubble whole beside it',
  );
  check(
    (await inside(player)) && over.length === 0,
    `sound, 360 px: the pill whole in the header, nothing past it (${over.join(', ') || 'none'})`,
  );
  await s.locator('.app-pane[data-app="web"]').getByRole('combobox', { name: 'Adresse du site' }).hover();
  await both(small, '52h-sound-360');
  await player.locator('.snd-play').hover();
  const menu = s.getByRole('dialog', { name: 'Ce qui joue' });
  check(
    (await until(async () => (await menu.count()) === 1)) && (await inside(menu)),
    'sound, 360 px: « Ce qui joue » inside the panel',
  );
  await both(small, '52i-sound-menu-360');
  await player.locator('.snd-mute').hover();
  const gauge = player.getByRole('slider', { name: 'Volume de Slopesque' });
  check(
    (await until(async () => (await gauge.count()) === 1)) && (await inside(s.locator('.snd-gauge-pop'))),
    'sound, 360 px: the volume gauge inside the panel',
  );
  await both(small, '52j-sound-gauge-360');
  await small.page.close();
  await b.page.bringToFront();
}
