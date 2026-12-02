// The Navigateur app (openspec: add-browser-app), on test sites served by the harness (lib.mjs SITES, no network). A,
// the tracking given (webNavigation, in its test profile): its default background; a text that is no address refused,
// no search; a site opened (https:// added, the green pill), a link followed inside it (the address follows); a
// bookmark as a suggestion — Entrée opens the text, never it, Tab fills the field with it; Partager posts the address
// in the chat (B sees the link); a site refusing the frame and a page http under the https page: the compatibility
// card. A link of the chat: its menu (at the keyboard too: Escape gives the focus back) opens it in the Navigateur. B,
// without the tracking, the app opened by `/apps navigateur`: the note and « Autoriser le suivi », Partager blocked.
// Light and dark. Run after apps() (the Chat activity, no app open); leaves no app open.
import { SITES, check, shot, until } from '../lib.mjs';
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
      (await pane.locator('.browser-pill').count()) === 0,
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
      (await pane.locator('.browser-pill.ok').textContent()) === 'https' &&
      (await field.inputValue()) === `${SITES.ok}/`,
    'browser: the site opened, https:// added, the green pill',
  );
  await f.frameLocator('iframe.browser-frame').locator('#next').click();
  check(
    await until(async () => (await field.inputValue()) === `${SITES.ok}/page-2`, 8000),
    'browser: a link followed in the site, the address follows (webNavigation)',
  );
  await shot(a.page, '45b-browser-site');

  // a bookmark as a suggestion: Entrée opens the text, never it; Tab fills the field with it
  await pane.getByRole('button', { name: 'Ajouter aux signets' }).click();
  check(
    (await pane.getByRole('button', { name: 'Retirer des signets' }).getAttribute('aria-pressed')) === 'true',
    'browser: the page bookmarked (the star pressed)',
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
        `${SITES.refuse}/`,
    'browser: a site refusing the frame (X-Frame-Options): the compatibility card, « Ouvrir dans un nouvel onglet »',
  );
  await shot(a.page, '45d-browser-refused');
  await go(`${SITES.plain}/`);
  check(
    (await until(async () =>
      ((await card.textContent().catch(() => '')) ?? '').includes('Une page http ne s’affiche pas ici'),
    )) && (await pane.locator('.browser-pill.neutral').textContent()) === 'http',
    'browser: a page http under the https page: said (mixed content), the grey pill',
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

  // B, without the tracking, opens it by the chat's command: the note, « Autoriser le suivi », Partager blocked
  const g = b.frame,
    paneB = g.locator('.app-pane[data-app="web"]');
  await say(g, '/apps navigateur');
  check(
    await until(async () => (await g.locator('.app-pane[data-app="web"]:not([hidden]) .browser').count()) === 1, 8000),
    '/apps navigateur: the Navigateur opens on the stage',
  );
  const fieldB = paneB.getByRole('combobox', { name: 'Adresse du site' });
  await fieldB.fill('site.test');
  await fieldB.press('Enter');
  check(
    (await until(async () => (await paneB.locator('.browser-untracked').count()) === 1)) &&
      (await paneB.getByRole('button', { name: 'Autoriser le suivi' }).count()) === 1 &&
      (await paneB.getByRole('button', { name: 'Partager dans le chat' }).getAttribute('aria-disabled')) === 'true',
    'browser without tracking: the note, « Autoriser le suivi », Partager blocked',
  );
  await shot(b.page, '45g-browser-untracked-dark');
  await closeBrowser(g);
}
