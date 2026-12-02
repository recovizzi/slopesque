// The Navigateur's Précédent and Suivant (openspec: add-browser-app, « Précédent et Suivant »; design.md, decision 14),
// on the harness's test sites (lib.mjs SITES, no network). A (the tracking given; both greyed on the default
// background: browser.mjs): site.test, then /b — Suivant greyed at the end; Précédent reopens site.test, Suivant /b
// again; back, then a new address /c drops /b; a link followed inside the site is stacked (the tracking), Précédent
// reopens the page before it; Alt+→ / Alt+← from the buttons, never the tab; the tab's own history gains only the
// entry of the site's link (an address opened, Précédent, Suivant: a frame made again, none). A narrow panel (360 px,
// the same device: the stack found again): the bar fits. Light and dark.
import { SITES, check, shot, until } from '../lib.mjs';
import { closeSmall, inside, overflows, say, scheme } from './helpers.mjs';

const usable = async button => (await button.getAttribute('aria-disabled')) !== 'true';

/** A's steps, the Navigateur open on a site: the buttons, the stack, the tab's history untouched. */
export async function backForward({ A, a, pane, field, site, go }) {
  const f = a.frame,
    back = pane.getByRole('button', { name: 'Précédent', exact: true }),
    forward = pane.getByRole('button', { name: 'Suivant', exact: true });
  const at = url =>
    until(async () => (await site.getAttribute('src').catch(() => '')) === url && (await field.inputValue()) === url);
  const [first, second, third] = [`${SITES.ok}/`, `${SITES.ok}/b`, `${SITES.ok}/c`];
  await go('site.test');
  check(await at(first), 'back/forward: site.test opened');
  const tab = await a.page.evaluate(() => history.length);
  await go(second);
  check(
    (await at(second)) && (await usable(back)) && !(await usable(forward)),
    'back/forward: a second address, Précédent usable, Suivant greyed (aria-disabled)',
  );
  await back.click();
  check(
    (await at(first)) && (await until(async () => await usable(forward))),
    'back/forward: Précédent reopens the address before, Suivant usable',
  );
  await shot(a.page, '45b1-browser-back-light');
  await scheme(a, 'dark');
  await shot(a.page, '45b2-browser-back-dark');
  await scheme(a, 'light');
  await forward.click({ force: true }); // aria-disabled only while it was greyed: Playwright waits for it otherwise
  check(
    (await at(second)) && (await until(async () => !(await usable(forward)))),
    'back/forward: Suivant reopens the next one, then greyed at the end',
  );
  await a.page.mouse.move(0, 0); // no tooltip over the bar
  await shot(a.page, '45b5-browser-forward-end');
  await back.click();
  check(await at(first), 'back/forward: back again');
  await go(third);
  check(
    (await at(third)) && (await until(async () => !(await usable(forward)))),
    'back/forward: a new address after going back: Suivant greyed (the next one dropped)',
  );
  await back.click();
  check(await at(first), 'back/forward: Précédent from the new address skips the dropped one');

  // a link followed inside the site: stacked (the tracking), Précédent reopens the page before it
  await f.frameLocator('iframe.browser-frame').locator('#next').click();
  check(
    (await until(async () => (await field.inputValue()) === `${SITES.ok}/page-2`, 8000)) &&
      (await until(async () => !(await usable(forward)))),
    'back/forward: a link inside the site stacked (the next ones dropped), the field follows',
  );
  await back.click();
  check(await at(first), 'back/forward: Précédent from the link’s page reopens the page before it');
  // Alt+→ / Alt+← from the button: the Navigateur's stack, never the tab
  await forward.focus();
  await a.page.keyboard.press('Alt+ArrowRight');
  check(await at(`${SITES.ok}/page-2`), 'back/forward: Alt+→ goes forward');
  await back.focus();
  await a.page.keyboard.press('Alt+ArrowLeft');
  check(await at(first), 'back/forward: Alt+← goes back');
  check(
    a.page.url() === 'https://example.org/' &&
      (await until(async () => (await a.page.evaluate(() => history.length)) === tab + 1)),
    `back/forward: the tab's history gained only the site's link (${tab} → ${await a.page.evaluate(() => history.length)}), the page visited still there`,
  );

  // a narrow panel of the same device: the Navigateur shown again (the open apps kept), its stack found again
  const small = await A.open({ w: 360, h: 620 }),
    g = small.frame,
    paneS = g.locator('.app-pane[data-app="web"]');
  const showing = () => g.locator('.app-pane[data-app="web"]:not([hidden]) .browser').count();
  if (!(await until(async () => (await showing()) === 1, 15000))) await say(g, '/apps navigateur');
  const bar = paneS.locator('.browser-bar');
  check(
    (await until(
      async () =>
        (await paneS
          .locator('iframe.browser-frame')
          .getAttribute('src')
          .catch(() => '')) === first,
    )) &&
      (await usable(paneS.getByRole('button', { name: 'Précédent', exact: true }))) &&
      (await usable(paneS.getByRole('button', { name: 'Suivant', exact: true }))),
    'back/forward: another panel finds the stack again (the app’s memory)',
  );
  const fieldW = await paneS.locator('input[name="address"]').evaluate(e => e.getBoundingClientRect().width);
  check(
    (await overflows(g, '.browser-bar')).length === 0 &&
      (await inside(bar.getByRole('button', { name: 'Ajouter aux signets' }))) &&
      (await inside(bar.getByRole('button', { name: 'Précédent', exact: true }))) &&
      fieldW >= 100,
    `back/forward at 360 px: the bar fits (nothing past the panel, the field ${Math.round(fieldW)} px)`,
  );
  await shot(small.page, '45b3-browser-back-360-light');
  await scheme(small, 'dark');
  await shot(small.page, '45b4-browser-back-360-dark');
  await closeSmall(small, a);
}
