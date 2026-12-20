// The reader's on-screen ◀ ▶ clicked as a reader does (spec « Commandes du lecteur »), in the downloaded single file
// and the published book in their test mode (`window.__MPH_TEST__`): the pointer moved first (the bar hides after 3 s
// without it), then ▶ turns a page forward and ◀ back — the position, the page indicator and the address `#page-N`
// follow, no error in the page. The keys and the test API turn pages on their own path: only a click tries the buttons.
import { check, until } from '../lib.mjs';
import { idle, state } from './engine.mjs';

/** The buttons' accessible names in the book's language (the reader's dictionary, `i18n.ts`). */
const NAMES = {
  fr: { previous: 'Page précédente', next: 'Page suivante' },
  en: { previous: 'Previous page', next: 'Next page' },
};

/** Where the reader is: its position, its page indicator, its address. */
const seen = async page => ({
  position: (await state(page)).position,
  indicator: await page.locator('.mph-indicator').innerText(),
  hash: await page.evaluate(() => location.hash),
});

/** One button clicked, the pointer brought to it first; what the reader shows once still. */
async function press(page, name, from) {
  const button = page.getByRole('button', { name, exact: true });
  // the bar hides 3 s after the pointer last moved and then lets a click through to the canvas, and a click's retries
  // never move the pointer: on a slow machine the pointer is brought again before each try
  for (let tries = 1; ; tries++) {
    const box = await button.boundingBox();
    if (box) {
      await page.mouse.move(box.x - 40, box.y - 40);
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
    }
    try {
      await button.click({ timeout: 2500 });
      break;
    } catch (e) {
      if (tries === 4) throw e;
    }
  }
  await until(async () => (await state(page)).position !== from, 10000);
  await idle(page);
  return seen(page);
}

/** ▶ then ◀ clicked in `page` (a reader in its test mode, settled on a spread with a next one). */
export async function clickTurns(page, label) {
  const errors = [];
  const onError = e => errors.push(e.message);
  page.on('pageerror', onError);
  const lang = await page.evaluate(() => document.documentElement.lang);
  const names = NAMES[lang];
  if (!names) return check(false, `${label}: the reader's buttons named in its language (« ${lang} »)`);
  await idle(page);
  const before = await seen(page);
  const ahead = await press(page, names.next, before.position);
  const back = await press(page, names.previous, ahead.position);
  page.off('pageerror', onError);
  check(
    ahead.position === before.position + 1 &&
      ahead.indicator !== before.indicator &&
      ahead.hash !== before.hash &&
      back.position === before.position &&
      back.indicator === before.indicator &&
      back.hash === before.hash &&
      errors.length === 0,
    `${label}: « ${names.next} » then « ${names.previous} » clicked turn the pages (${before.position} « ${before.indicator} » ${before.hash || '–'} → ${ahead.position} « ${ahead.indicator} » ${ahead.hash || '–'} → ${back.position} « ${back.indicator} » ${back.hash || '–'}; ${errors.join(' | ') || 'no error'})`,
  );
}
