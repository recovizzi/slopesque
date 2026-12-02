// The Navigateur app (openspec: add-browser-app), on test sites served by the harness (lib.mjs SITES, no network). A,
// the tracking given (webNavigation, in its test profile): its default background; a text that is no address refused,
// no search; a site opened (https:// added, the lock-only pill, green; red when http), a link followed inside it (the address follows); a
// bookmark as a suggestion — Entrée opens the text, never it, Tab fills the field with it; Partager posts the address
// in the chat (B sees the link); a site refusing the frame and a page http under the https page: the compatibility
// card (« Afficher quand même »: A hasn't the frame bypass). A link of the chat: its menu (at the keyboard too: Escape gives the focus back) opens it in the Navigateur. B,
// without the tracking, the app opened by `/apps navigateur`: the floating card and « Autoriser le suivi », « Fermer »
// (the frame at its full height, not back at the next address), Partager blocked and bringing the card back; B has the
// frame bypass (declarativeNetRequest): its session rule while the app is open, removed with it.
// Light and dark. Run after apps() (the Chat activity, no app open); leaves no app open.
import { SITES, check, shot, until } from '../lib.mjs';
import { bypassRuleGone, bypassRuleIn } from './browser-bypass.mjs';
import { say, scheme } from './helpers.mjs';

const rail = frame => frame.locator('.app-rail');
async function openBrowser(frame) {
  await rail(frame).getByRole('button', { name: 'Applications', exact: true }).click();
  await frame.locator('.launcher').getByRole('button', { name: 'Navigateur', exact: true }).click();
  await frame.locator('.app-pane[data-app="web"] .browser').waitFor();
}
async function closeBrowser(frame) {
  await rail(frame).getByRole('button', { name: 'Fermer Navigateur' }).click();
  const dialog = frame.getByRole('alertdialog');
  await dialog.getByRole('button', { name: 'Fermer', exact: true }).click();
  await until(async () => (await frame.locator('.app-pane[data-app="web"]').count()) === 0);
}

export async function browser({ a, b }) {
  const f = a.frame,
    pane = f.locator('.app-pane[data-app="web"]'),
    field = pane.getByRole('combobox', { name: 'Adresse du site' }),
    site = pane.locator('iframe.browser-frame');
  const go = async text => {
    await field.fill(text);
    await field.press('Enter');
  };
  await openBrowser(f);
  check(
    (await pane.getByRole('heading', { name: 'Ouvre un site' }).count()) === 1 &&
      (await site.count()) === 0 &&
      (await pane.locator('.input-addon').count()) === 0,
    'browser: its default background (« Ouvre un site »), no site, no pill',
  );
  await shot(a.page, '45a-browser-home');

  await go('tarot règles');
  check(
    await until(async () =>
      (
        (await pane
          .getByRole('alert')
          .textContent()
          .catch(() => '')) ?? ''
      ).startsWith("« tarot règles » n'est pas une adresse"),
    ),
    'browser: a text that is no address refused, no search',
  );
  await go('site.test');
  check(
    (await until(async () => (await site.getAttribute('src').catch(() => '')) === `${SITES.ok}/`)) &&
      (await pane.locator('.input-addon.ok').textContent()) === '' &&
      (await pane.getByRole('img', { name: 'Connexion sécurisée (https)' }).count()) === 1 &&
      (await field.inputValue()) === `${SITES.ok}/`,
    'browser: the site opened, https:// added, the pill a closed lock alone (no text)',
  );
  const rgb = async sel =>
    (await pane.locator(sel).evaluate(e => getComputedStyle(e).backgroundColor)).match(/\d+/g).map(Number);
  const [gr, gg, gb] = await rgb('.input-addon');
  check(gg > gr && gg > gb, `browser: the https pill is on a green background (${gr},${gg},${gb})`);
  await shot(a.page, '45b0-browser-https-light');
  await f.frameLocator('iframe.browser-frame').locator('#next').click();
  check(
    await until(async () => (await field.inputValue()) === `${SITES.ok}/page-2`, 8000),
    'browser: a link followed in the site, the address follows (webNavigation)',
  );
  // the pill is the field's prefix: same height, touching (no gap), the same row
  const box = async sel => pane.locator(sel).evaluate(e => e.getBoundingClientRect().toJSON());
  const [pill, input] = [await box('.input-addon'), await box('input[name="address"]')];
  check(
    Math.abs(pill.height - input.height) < 1 &&
      Math.abs(pill.top - input.top) < 1 &&
      Math.abs(pill.right - input.left) < 1,
    `browser: the pill is fused to the address field (same height ${pill.height}/${input.height}, touching)`,
  );
  await shot(a.page, '45b-browser-site');

  // a bookmark as a suggestion: Entrée opens the text, never it; Tab fills the field with it
  await pane.getByRole('button', { name: 'Ajouter aux signets' }).click();
  check(
    (await pane.getByRole('button', { name: 'Retirer des signets' }).getAttribute('aria-pressed')) === 'true',
    'browser: the page bookmarked (the ribbon pressed)',
  );
  check(
    (await pane
      .getByRole('button', { name: 'Retirer des signets' })
      .locator('svg')
      .evaluate(e => getComputedStyle(e).fill)) !== 'none',
    'browser: the bookmark ribbon is filled once bookmarked',
  );
  await field.fill('brouillon');
  await pane.getByRole('button', { name: 'Recharger' }).click();
  check(
    await until(async () => (await field.inputValue()) === `${SITES.ok}/page-2`),
    'browser: Recharger puts the page address back in the field',
  );
  await field.click();
  await field.fill('');
  await field.pressSequentially('page');
  const options = pane.getByRole('option');
  check(
    await until(
      async () => (await options.count()) === 1 && (await options.first().textContent()) === `${SITES.ok}/page-2`,
    ),
    'browser: the bookmarks as suggestions, filtered as typed',
  );
  await shot(a.page, '45c-browser-suggestions');
  await field.press('Enter');
  check(
    await until(async () =>
      (
        (await pane
          .getByRole('alert')
          .textContent()
          .catch(() => '')) ?? ''
      ).startsWith('« page »'),
    ),
    'browser: Entrée opens the text, not the suggestion',
  );
  await field.fill('');
  await field.pressSequentially('page');
  await field.press('Tab');
  check(
    (await field.inputValue()) === `${SITES.ok}/page-2` && (await field.evaluate(e => e === document.activeElement)),
    'browser: Tab fills the field with the suggestion (the focus stays)',
  );
  await field.press('Enter');

  // Partager: the address in the chat
  await pane.getByRole('button', { name: 'Partager dans le chat' }).click();
  const shared = b.frame.locator(`.msg-link[href="${SITES.ok}/page-2"]`);
  check(
    await until(async () => (await shared.count()) >= 1),
    'browser: Partager posts the address in the chat (B sees it)',
  );

  // a site refusing the frame; a page http under the https page
  await go('refuse.test');
  const card = pane.locator('.browser-failure-card');
  check(
    (await until(
      async () => ((await card.textContent().catch(() => '')) ?? '').includes('Ce site refuse d’être affiché ici'),
      8000,
    )) &&
      (await site.count()) === 0 &&
      (await card.getByRole('link', { name: 'Ouvrir dans un nouvel onglet' }).getAttribute('href')) ===
        `${SITES.refuse}/` &&
      (await card.getByRole('button', { name: 'Afficher quand même' }).count()) === 1,
    'browser: a site refusing the frame (X-Frame-Options): the compatibility card, « Ouvrir dans un nouvel onglet », « Afficher quand même » (the bypass not given)',
  );
  await shot(a.page, '45d-browser-refused');
  await go(`${SITES.plain}/`);
  check(
    (await until(async () =>
      ((await card.textContent().catch(() => '')) ?? '').includes('Une page http ne s’affiche pas ici'),
    )) && (await pane.getByRole('img', { name: 'Connexion non sécurisée (http)' }).count()) === 1,
    'browser: a page http under the https page: said (mixed content), the open lock pill',
  );
  const [hr, hg, hb] = await rgb('.input-addon');
  check(hr > hg + 60 && hr > hb + 60, `browser: the http pill is on a red background (${hr},${hg},${hb})`);
  check(
    (await pane
      .getByRole('button', { name: 'Ajouter aux signets' })
      .locator('svg')
      .evaluate(e => getComputedStyle(e).fill)) === 'none',
    'browser: the ribbon is an outline when the address is not bookmarked',
  );
  await scheme(a, 'dark');
  await shot(a.page, '45e-browser-http-dark');
  await scheme(a, 'light');

  // a link of the chat: its menu, at the keyboard too; « Ouvrir dans le navigateur intégré »
  await rail(f).getByRole('button', { name: 'Salon', exact: true }).click();
  const link = f.locator(`.chat-stage .msg-link[href="${SITES.ok}/page-2"]`).last();
  await link.waitFor();
  await link.click();
  const menu = f.getByRole('menu', { name: 'Ouvrir le lien' });
  check(
    await until(
      async () =>
        (await menu.getByRole('menuitem').allTextContents()).join('|') ===
        'Ouvrir dans le navigateur intégré|Ouvrir dans un nouvel onglet',
    ),
    'chat link: a click offers the Navigateur or a new tab',
  );
  check(
    await menu
      .getByRole('menuitem')
      .first()
      .evaluate(e => e === document.activeElement),
    'chat link: the menu has its first choice focused',
  );
  await shot(a.page, '45f-chat-link-menu');
  await a.page.keyboard.press('Escape');
  check(
    (await menu.count()) === 0 && (await link.evaluate(e => e === document.activeElement)),
    'chat link: Escape closes the menu, the focus back on the link',
  );
  await link.press('Enter');
  await menu.getByRole('menuitem', { name: 'Ouvrir dans le navigateur intégré' }).click();
  check(
    await until(
      async () =>
        !(await pane.evaluate(e => e.hidden)) &&
        (await site.getAttribute('src').catch(() => '')) === `${SITES.ok}/page-2`,
    ),
    'chat link: « Ouvrir dans le navigateur intégré » shows the Navigateur on it',
  );
  await closeBrowser(f);
  // the bookmarks outlive the app: closed, reopened, they are still there (the last address is not)
  await openBrowser(f);
  check(
    (await site.count()) === 0 &&
      (await pane.getByRole('group', { name: 'Tes signets' }).getByRole('button').count()) >= 1 &&
      (await pane.getByRole('group', { name: 'Tes signets' }).textContent()).includes('site.test'),
    'browser: the app closed and reopened keeps its bookmarks, not its last address',
  );
  await shot(a.page, '45f2-browser-bookmarks-reopened');
  await closeBrowser(f);

  // B, without the tracking, opens it by the chat's command: the note, « Autoriser le suivi », Partager blocked
  const g = b.frame,
    paneB = g.locator('.app-pane[data-app="web"]');
  await say(g, '/apps navigateur');
  check(
    await until(async () => (await g.locator('.app-pane[data-app="web"]:not([hidden]) .browser').count()) === 1, 8000),
    '/apps navigateur: the Navigateur opens on the stage',
  );
  // B has the frame bypass: its session rule, only the frames the panel navigates in its tab, while the app is open
  check(await bypassRuleIn(g), 'browser with the bypass: its rule (the frames the panel navigates, in its tab)');
  const fieldB = paneB.getByRole('combobox', { name: 'Adresse du site' });
  await fieldB.fill('site.test');
  await fieldB.press('Enter');
  const cardB = paneB.getByRole('group', { name: 'Suivi de navigation' }),
    stageB = paneB.locator('.browser-stage'),
    shareB = paneB.getByRole('button', { name: 'Partager dans le chat' });
  const heights = async () => ({
    frame: await paneB.locator('iframe.browser-frame').evaluate(e => e.getBoundingClientRect().height),
    stage: await stageB.evaluate(e => e.getBoundingClientRect().height),
  });
  check(
    (await until(async () => (await cardB.count()) === 1)) &&
      (await cardB.getByRole('button', { name: 'Autoriser le suivi' }).count()) === 1 &&
      (await shareB.getAttribute('aria-disabled')) === 'true',
    'browser without tracking: the floating card, « Autoriser le suivi », Partager blocked',
  );
  const open = await heights();
  const over = await cardB.evaluate(e => {
    const c = e.getBoundingClientRect(),
      s = e.closest('.browser-stage').getBoundingClientRect();
    return c.top >= s.top && c.bottom <= s.bottom && c.left >= s.left && c.right <= s.right;
  });
  check(
    Math.abs(open.frame - open.stage) < 1 && over,
    'browser without tracking: the card floats over the frame (it takes none of its height)',
  );
  await scheme(b, 'dark');
  await shot(b.page, '45g-browser-untracked-dark');
  await scheme(b, 'light');
  await shot(b.page, '45h-browser-untracked-light');
  await scheme(b, 'dark');
  await cardB.getByRole('button', { name: 'Fermer', exact: true }).click();
  check(
    (await cardB.count()) === 0 &&
      Math.abs((await heights()).frame - (await heights()).stage) < 1 &&
      (await shareB.evaluate(e => e === document.activeElement)),
    'browser without tracking: « Fermer » hides the card, the frame has its full height, the focus on Partager',
  );
  await shot(b.page, '45i-browser-card-closed');
  await fieldB.fill('site.test/page-2');
  await fieldB.press('Enter');
  check(
    (await until(async () => (await paneB.locator('iframe.browser-frame').count()) === 1)) &&
      (await cardB.count()) === 0,
    'browser without tracking: another address, the card does not come back',
  );
  await shareB.click({ force: true }); // aria-disabled: Playwright waits for it, the click must go through
  check(
    (await until(async () => (await cardB.count()) === 1)) &&
      (await cardB.getByRole('button', { name: 'Autoriser le suivi' }).evaluate(e => e === document.activeElement)) &&
      (await shareB.getAttribute('aria-disabled')) === 'true',
    'browser without tracking: Partager, blocked, brings the card back (focus on « Autoriser le suivi »)',
  );
  await closeBrowser(g);
  check(await bypassRuleGone(g), 'browser with the bypass: the rule removed with the app');
}
