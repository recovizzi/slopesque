// The away icon in the players list: its rounded duration in the library's tooltip (hovered, or focused with Tab; the
// same text the icon's label for screen readers), and a 20-letter wide pseudo (the name is cut, the icon and its
// tooltip stay visible, inside the panel), at the usual panel width and at the narrowest one (360 px).
import { check, setViewport, shot, until } from '../lib.mjs';
import { tipSaying } from '../page.mjs';

const HOUR = 3_600_000;
// « Absence : 5 h », and for the host's eyes the hint of /hote after it
const is5h = text => /^Absence : 5 h( · |$)/.test(text ?? '');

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
  await icon.hover();
  const first = await tipSaying(a.frame, text => text.startsWith('Absence : '));
  check(
    !!first?.inside &&
      (await icon.getAttribute('aria-label')) === first.text &&
      (await icon.getAttribute('title')) === null,
    `the away icon has its tooltip, the library's, inside the panel (« ${first?.text} »), the same its label`,
  );
  await iconKept(wide, 'usual width');
  // A's clock 5 h 20 ahead: the tooltip is rounded (« 5 h »), never a count of minutes; it follows while shown
  await a.frame.evaluate(
    skew => {
      const real = Date.now;
      window.__realNow = real;
      Date.now = () => real() + skew;
    },
    5 * HOUR + 20 * 60_000,
  );
  const hovered = await tipSaying(a.frame, is5h, 40000);
  check(!!hovered, `away for 5 h 20: the tooltip says « Absence : 5 h » (« ${hovered?.text} »)`);
  await shot(a.page, '04b-away-hover');
  // the keyboard: the icon focused shows the same tooltip
  await a.frame.locator('[data-name="text"]').hover();
  await icon.focus();
  check(!!(await tipSaying(a.frame, is5h)), 'the away icon focused with the keyboard shows its tooltip');
  await icon.evaluate(e => e.blur());
  // the narrowest panel (360 px): the players' drawer opened over the stage
  await setViewport(a.page, { width: 384, height: 760 });
  const drawer = a.frame.locator('.drawer-left');
  check(await until(async () => (await a.frame.evaluate(() => innerWidth)) === 360), 'the panel is 360 px wide');
  if (!(await drawer.evaluate(e => e.offsetWidth > 0))) await a.frame.getByRole('button', { name: 'Joueurs' }).click();
  check(await until(async () => (await drawer.evaluate(e => e.offsetWidth)) > 100), 'the players drawer is open');
  await iconKept(wide, '360 px');
  await wide.locator('.presence').hover();
  const small = await tipSaying(a.frame, is5h);
  check(
    !!small?.inside && small.width === 360,
    `360 px: the tooltip of ${LONG.length}-letter pseudo is there, inside the panel (« ${small?.text} »)`,
  );
  await shot(a.page, '04c-away-360');
  await a.frame.evaluate(() => (Date.now = window.__realNow));
  await setViewport(a.page, { width: 1280, height: 760 });
}
