// The books host's home book (openspec add-book-app, R3-12): `/` of the books' origin opened by a browser without the
// extension, at 780 and 360 px wide — the presentation book « Ma Petite Histoire » in the server's 3D reader (its
// title, its Open Graph picture, the canvas drawing it), nowhere the game's name (the page, its words, its headers);
// the book read cover to back cover, a shot at each place. The API host's own `/` stays the server's page.
import { chromium } from 'playwright';
import { BOOKS_URL, check, SERVER, shot, until } from '../lib.mjs';

const SIZES = [
  { w: 780, h: 620 },
  { w: 360, h: 640 },
];

/** The home book read at `size`: the places shown (their label), and what was found wrong. */
async function read(browser, size) {
  const page = await browser.newPage({ viewport: { width: size.w, height: size.h } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const res = await page.goto(`${BOOKS_URL}/?test=1`);
  const headers = Object.entries(res?.headers() ?? {}).map(([k, v]) => `${k}: ${v}`);
  const ready = await until(() => page.evaluate(() => !!window.__MPH_TEST__), 30000);
  const seen = { status: res?.status() ?? 0, title: await page.title(), ready, errors, labels: [] };
  seen.og = await page.locator('meta[property="og:image"]').getAttribute('content');
  seen.named = [await page.content(), await page.locator('body').innerText(), ...headers].some(t =>
    /slopesque/i.test(t),
  );
  if (!ready) return { ...seen, close: () => page.close() };
  // the test's clock: the book's arrival played out (its loading bar gone) before reading
  seen.arrived = await page.evaluate(() => {
    window.__MPH_TEST__.advance(4000);
    return window.__MPH_TEST__.getState().arrived;
  });
  seen.arrived &&= await until(
    () =>
      page
        .locator('.mph-loading')
        .count()
        .then(n => n === 0),
    5000,
  );
  for (let position = 0; ; position++) {
    const state = await page.evaluate(async p => {
      window.__MPH_TEST__.goToSpread(p);
      await window.__MPH_TEST__.whenIdle();
      return window.__MPH_TEST__.getState();
    }, position);
    if (state.position !== position) break;
    seen.labels.push(state.label);
    await shot(page, `97-book-home-${size.w}-${String(position).padStart(2, '0')}`);
  }
  return { ...seen, close: () => page.close() };
}

export async function homeBook() {
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  for (const size of SIZES) {
    const s = await read(browser, size);
    check(
      s.status === 200 && s.title === 'Ma Petite Histoire' && s.ready && s.og?.startsWith(`${BOOKS_URL}/_/home/`),
      `book home (${size.w} px): ${BOOKS_URL}/ — « ${s.title} », its preview ${s.og}, the reader there (${s.status}; ${s.errors.join(' | ') || 'no error'})`,
    );
    check(
      s.arrived &&
        s.labels.length >= 7 &&
        s.labels[0] === 'Couverture' &&
        s.labels.at(-1) === 'Quatrième de couverture',
      `book home (${size.w} px): arrived, then read from cover to back cover — ${s.labels.join(', ')}`,
    );
    check(
      !s.named && s.errors.length === 0,
      `book home (${size.w} px): the game's name nowhere (page, words, headers)`,
    );
    await s.close();
  }
  await browser.close();
  const own = await (await fetch(`${SERVER}/`)).text();
  check(!own.includes('mph-manifest'), 'book home: the API host’s own / unchanged (not the home book)');
}
