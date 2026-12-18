// The published reader without WebGL (openspec add-book-app, book-reader « Lecteur de secours sans WebGL »): the books
// host's home book — the server's reader, as a published book's — opened at `#page-3` by a browser whose 3D is off
// (`--disable-3d-apis`): the 2D reader shows its spread as pictures, with its message, the page indicator and the
// address of the 3D reader; ▶ and the arrow turn it; − and + zoom the double page, dragged once zoomed; no error.
import { chromium } from 'playwright';
import { BOOKS_URL, check, shot, until } from '../lib.mjs';

/** The 2D reader's state in the page: its pictures (loaded or not), its zoom, the indicator, the address. */
const seen = page =>
  page.evaluate(() => {
    const box = document.querySelector('.mph-flat');
    const pictures = [...(box?.querySelectorAll('img') ?? [])];
    return {
      flat: !!box,
      canvas: !!document.querySelector('canvas'),
      pictures: pictures.length,
      loaded: pictures.length > 0 && pictures.every(p => p.complete && p.naturalWidth > 0),
      transform: box?.style.transform ?? '',
      message: document.querySelector('.mph-message')?.textContent ?? '',
      label: document.querySelector('.mph-indicator')?.textContent ?? '',
      hash: location.hash,
    };
  });

/** The pointer moved: the controls, hidden after 3 s without it, come back. */
const wake = async page => {
  await page.mouse.move(20, 20);
  await page.mouse.move(24, 24);
};

export async function flatReader() {
  const browser = await chromium.launch({ args: ['--disable-3d-apis'] });
  const page = await browser.newPage({ viewport: { width: 780, height: 620 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${BOOKS_URL}/#page-3`);
  const noGl = await page.evaluate(() => !new OffscreenCanvas(1, 1).getContext('webgl2'));
  const shown = await until(async () => {
    const s = await seen(page);
    return s.flat && s.loaded && s;
  }, 30000);
  check(
    noGl && !!shown && !shown.canvas && shown.pictures === 2 && /3D/.test(shown.message) && /3/.test(shown.label),
    `book flat reader: the published reader without WebGL 2 (${noGl ? 'none in this browser' : 'still there'}) reads in 2D at #page-3 — ${shown ? `${shown.pictures} pictures loaded, « ${shown.message} », « ${shown.label} », ${shown.hash}` : 'not shown'}`,
  );
  await shot(page, 'book-flat-reader-780');

  await wake(page);
  await page.getByRole('button', { name: 'Page suivante' }).click();
  await page.keyboard.press('ArrowRight');
  const turned = await until(async () => {
    const s = await seen(page);
    return s.loaded && s.hash !== shown?.hash && s.label !== shown?.label && s;
  }, 10000);
  check(
    !!turned && /^#page-\d+$/.test(turned.hash),
    `book flat reader: ▶ then the arrow turn it — « ${turned?.label} », ${turned?.hash}`,
  );

  const zoomIn = page.getByRole('button', { name: 'Zoomer' });
  await wake(page);
  await zoomIn.click();
  await zoomIn.click();
  const zoomed = (await seen(page)).transform;
  const box = await page.locator('.mph-flat').boundingBox();
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 60, at.y + 20, { steps: 4 });
  await page.mouse.up();
  const dragged = (await seen(page)).transform;
  await shot(page, 'book-flat-reader-zoomed-780');
  await page.keyboard.press('-');
  await wake(page);
  await page.getByRole('button', { name: 'Dézoomer' }).click();
  const back = (await seen(page)).transform;
  check(
    zoomed === 'translate(0px, 0px) scale(1.5625)' &&
      dragged === 'translate(60px, 20px) scale(1.5625)' &&
      back === '' &&
      errors.length === 0,
    `book flat reader: + zooms the double page (${zoomed}), dragged once zoomed (${dragged}), − back to it (« ${back} »); ${errors.join(' | ') || 'no error'}`,
  );
  await browser.close();
}
