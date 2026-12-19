// « Partager » in the published reader (openspec add-book-app, book-reader): on the published page only — in the bar
// on a computer, alone in the top right corner on a phone —; its menu opens on « Copier le lien » (first, before a
// thin line), then the targets, links to their share pages with the book's address in them (a new tab, `noopener`),
// the SMS on a phone only, « Plus… » only where the browser shares; Tab reaches every target and the row follows;
// « Copier le lien » copies the address — « Lien copié »; Escape and a click outside close it, the focus back on the
// button; nothing asked of another origin. The downloaded file never has the button (`noShareButton`).
import { chromium } from 'playwright';
import { check, shot, SOFT_GL, until } from '../lib.mjs';

const SCREENS = [
  { width: 1280, height: 800, colors: 'light' },
  { width: 390, height: 844, colors: 'dark' },
];

/** The share menu of the published book at `url`, on a computer and on a phone. */
export async function shareMenu(url) {
  const browser = await chromium.launch({ args: SOFT_GL });
  for (const { width, height, colors } of SCREENS) {
    const phone = width <= 560;
    const where = `book share (${width} px, ${colors})`;
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: phone,
      isMobile: phone,
      colorScheme: colors,
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const elsewhere = [];
    context.on('request', r => {
      if (new URL(r.url()).origin !== new URL(url).origin) elsewhere.push(r.url());
    });
    const page = await context.newPage();
    await page.goto(url);
    const button = page.getByRole('button', { name: 'Partager', exact: true });
    const dialog = page.getByRole('dialog', { name: 'Partager ce livre' });
    check(await until(async () => (await button.count()) === 1, 30000), `${where}: « Partager » on the published page`);
    const inBar = await button.evaluate(b => b.parentElement?.classList.contains('mph-controls'));
    check(
      phone
        ? !inBar && (await button.innerText()).trim() === ''
        : inBar && (await button.innerText()).includes('Partager'),
      `${where}: ${phone ? 'alone in the corner, its mark only' : 'in the bar, its mark and its word'}`,
    );
    // the controls hide after 3 s without the pointer moving: it moves, then the button is pressed
    const opened = await until(async () => {
      await page.mouse.move(width / 2, height / 3);
      await button.click({ timeout: 2000 }).catch(() => {});
      return dialog.isVisible();
    }, 20000);
    check(opened, `${where}: the menu opens, a dialog named « Partager ce livre »`);
    const menu = await page.evaluate(() => ({
      focus: document.activeElement?.getAttribute('data-target'),
      row: [...document.querySelector('.mph-share-row').children].map(
        c => c.getAttribute('data-target') ?? c.getAttribute('role') ?? c.className,
      ),
      links: [...document.querySelectorAll('.mph-share-list a')].map(a => ({
        id: a.dataset.target,
        name: a.getAttribute('aria-label'),
        href: a.href,
        target: a.target,
        rel: a.rel,
      })),
      more: document.querySelector('[data-target="more"]') !== null,
      share: typeof navigator.share === 'function',
    }));
    check(
      menu.focus === 'copy' && menu.row.join() === 'copy,separator,mph-share-scroller',
      `${where}: « Copier le lien » first, apart, the focus on it (${menu.row.join(', ')}; focus ${menu.focus})`,
    );
    const ids = menu.links.map(l => l.id);
    const encoded = encodeURIComponent(url);
    const whatsapp = menu.links.find(l => l.id === 'whatsapp');
    check(
      ids[0] === 'whatsapp' &&
        ids.includes('email') &&
        ids.includes('sms') === phone &&
        whatsapp?.name === 'Partager sur WhatsApp' &&
        menu.links.every(l => l.href.includes(encoded)) &&
        menu.links.every(l =>
          l.href.startsWith('https:') ? l.target === '_blank' && /noopener/.test(l.rel) : !l.target,
        ),
      `${where}: the targets ${ids.join(', ')} — links to their share pages with the address, a new tab, noopener`,
    );
    check(
      menu.more === menu.share,
      `${where}: « Plus… » ${menu.more ? 'shown' : 'absent'}, as the browser ${menu.share ? 'shares' : 'does not share'}`,
    );
    const reached = new Set();
    for (let i = 0; i < ids.length + 2; i++) {
      await page.keyboard.press('Tab');
      reached.add(await page.evaluate(() => document.activeElement?.getAttribute('data-target')));
    }
    const scrolled = await page.evaluate(() => document.querySelector('.mph-share-list').scrollLeft);
    check(
      ids.every(id => reached.has(id)) && scrolled > 0,
      `${where}: Tab reaches every target, the row follows (scrolled ${Math.round(scrolled)} px)`,
    );
    await shot(page, `96-book-share-${width}-${colors}`);
    await dialog.getByRole('button', { name: 'Copier le lien' }).click();
    const copied = await until(async () => (await dialog.innerText()).includes('Lien copié'), 5000);
    const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
    check(copied && clip === url, `${where}: « Copier le lien » — « Lien copié », ${clip}`);
    await page.keyboard.press('Escape');
    const back = await until(
      async () => !(await dialog.isVisible()) && (await button.evaluate(b => b === document.activeElement)),
      5000,
    );
    check(back, `${where}: Escape closes the menu, the focus back on « Partager »`);
    await page.mouse.move(width / 2, height / 3);
    await button.click({ timeout: 5000 }).catch(() => {});
    await until(() => dialog.isVisible(), 5000);
    await page.mouse.click(8, 8);
    check(await until(async () => !(await dialog.isVisible()), 5000), `${where}: a click outside closes the menu`);
    check(elsewhere.length === 0, `${where}: nothing asked of another origin (${elsewhere.join(', ') || 'none'})`);
    await context.close();
  }
  await browser.close();
}

/** A page with no address of its own (the downloaded file) has no « Partager » nor its menu. */
export async function noShareButton(page, label) {
  const found = await page.evaluate(() => document.querySelectorAll('.mph-share, .mph-share-sheet').length);
  check(found === 0, `${label}: no « Partager » in a file (${found})`);
}
