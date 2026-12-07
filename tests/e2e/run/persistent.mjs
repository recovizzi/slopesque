// « Rester ouvert sur toutes les pages »: a third player turns it on, changes page, opens a tab, closes everywhere.
import { check, holds, player, until } from '../lib.mjs';

export async function persistent() {
  const C = await player('light', { allSites: true });
  const { page, frame } = await C.open();
  await frame.locator('.room-card.welcome').getByRole('button', { name: 'Continuer avec ce code' }).click();
  await frame.getByText('Aucun salon').waitFor();
  await frame.getByRole('button', { name: 'Choisir un salon' }).click();
  await frame.getByRole('checkbox', { name: 'Rester ouvert sur toutes les pages' }).click(); // checked once the browser said yes
  check(
    await until(
      async () => await frame.getByRole('checkbox', { name: 'Rester ouvert sur toutes les pages' }).isChecked(),
    ),
    'persistent panel: turned on (permission given)',
  );
  await page.goto('https://example.org/autre-page');
  check(
    await until(async () => await page.evaluate(() => !!document.querySelector('slp-panel')), 8000),
    'persistent panel: back by itself on the next page',
  );
  const other = await C.ctx.newPage();
  await other.goto('https://example.org/troisieme');
  check(
    await until(async () => await other.evaluate(() => !!document.querySelector('slp-panel')), 8000),
    'persistent panel: also in a new tab',
  );
  const shown = p => p.evaluate(() => !!document.querySelector('slp-panel'));
  await C.pressIcon(other); // the icon (or the shortcut) closes it: closed everywhere, and it stays closed on the next page
  check(
    await until(async () => !(await shown(page)) && !(await shown(other)), 5000),
    'persistent panel: closed by the icon, closed everywhere at once',
  );
  await page.goto('https://example.org/quatrieme');
  check(
    await holds(async () => !(await shown(page)), 1500),
    'persistent panel: closed, it stays closed on the next page',
  );
  await C.pressIcon(page); // opened again by the icon: it follows the pages again
  check(
    await until(async () => await shown(other), 5000),
    'persistent panel: opened by the icon, open in the other tab too',
  );
  await page.goto('https://example.org/cinquieme');
  check(
    await until(async () => await shown(page), 8000),
    'persistent panel: opened by the icon, back on the next page',
  );
  await C.close();
}
