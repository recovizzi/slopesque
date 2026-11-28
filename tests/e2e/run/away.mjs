// The away icon in the players list: its tooltip's rounded duration, and a 20-letter wide pseudo (the name is cut,
// the icon and its tooltip stay visible), at the usual panel width and at the narrowest one (360 px).
import { check, shot, until } from '../lib.mjs';

const HOUR = 3_600_000;
// « Absence : 5 h », and for the host's eyes the hint of /hote after it
const is5h = title => /^Absence : 5 h( · |$)/.test(title ?? '');

// The row's name is cut, and the icon sits inside the row, visible, to the right of the name.
async function iconKept(wide, label) {
  const m = await wide.evaluate(row => {
    const r = row.getBoundingClientRect(),
      icon = row.querySelector('.presence').getBoundingClientRect(),
      text = row.querySelector('.player-name-text');
    return {
      cut: text.scrollWidth > text.clientWidth,
      inside: icon.width > 0 && icon.left >= r.left && icon.right <= r.right,
      after: icon.left >= text.getBoundingClientRect().right - 1,
    };
  });
  check(m.cut, `${label}: the long name is cut with an ellipsis`);
  check(m.inside && m.after, `${label}: the away icon is visible after the name, inside the row`);
}

export async function awayChecks({ a, wide, LONG }) {
  const icon = wide.locator('.presence');
  check((await icon.getAttribute('title')).startsWith('Absence : '), 'the away icon has its tooltip');
  await iconKept(wide, 'usual width');
  // A's clock 5 h 20 ahead: the tooltip is rounded (« 5 h »), never a count of minutes
  await a.frame.evaluate(
    skew => {
      const real = Date.now;
      window.__realNow = real;
      Date.now = () => real() + skew;
    },
    5 * HOUR + 20 * 60_000,
  );
  check(
    await until(async () => is5h(await icon.getAttribute('title')), 40000),
    'away for 5 h 20: the tooltip says « Absence : 5 h »',
  );
  await icon.hover();
  await shot(a.page, '04b-away-hover');
  // the narrowest panel (360 px): the players' drawer opened over the stage
  await a.page.setViewportSize({ width: 384, height: 760 });
  const drawer = a.frame.locator('.drawer-left');
  check(await until(async () => (await a.frame.evaluate(() => innerWidth)) === 360), 'the panel is 360 px wide');
  if (!(await drawer.evaluate(e => e.offsetWidth > 0))) await a.frame.getByRole('button', { name: 'Joueurs' }).click();
  check(await until(async () => (await drawer.evaluate(e => e.offsetWidth)) > 100), 'the players drawer is open');
  check(
    await until(async () => is5h(await wide.locator('.presence').getAttribute('title'))),
    `360 px: the tooltip of ${LONG.length}-letter pseudo is still there`,
  );
  await iconKept(wide, '360 px');
  await wide.locator('.presence').hover();
  await shot(a.page, '04c-away-360');
  await a.frame.evaluate(() => (Date.now = window.__realNow));
  await a.page.setViewportSize({ width: 1280, height: 760 });
}
