// « Publier en ligne » with two players (openspec add-book-app, book-publish; T-198): Léa publishes « Pipo
// en forêt » under a name of her choice (checked as typed: « Libre »), its progress, then its link: copied, its QR
// code, sent to the room's chat as the book's card (Hugo sees it: its cover loaded from the books' origin, its title,
// pages and end, « Lire » opening the chat's link menu; Léa's field untouched) — on the books' origin, never the
// server's —; a browser without the extension opens
// the address — the book's page from the books' origin, its Open Graph, its reader, back to its front endpaper without
// the endpaper changing once the page has landed (`endpaper-return.mjs`), ▶ and ◀ clicked turning its pages
// (`click-turns.mjs`) —; Hugo, another account, finds the name taken; Léa « Retirer… » (its confirmation says the
// previews sent elsewhere may stay): the address answers 404 « Ce livre n'est plus en ligne », Hugo's card turns
// offline without a reload, and the name is free again for Hugo. Its QR code downloaded and copied (`qr-share.mjs`).
// The publication's screens in light and dark at 360 and 780 px, its QR code's menus open too.
import { chromium } from 'playwright';
import { toRoom } from '../apps.mjs';
import { fieldValue } from '../field.mjs';
import { BOOKS_URL, check, SERVER, shot, SOFT_GL, until } from '../lib.mjs';
import { clickTurns } from './click-turns.mjs';
import { endpaperReturn } from './endpaper-return.mjs';
import { chooseOutput, openFinish, SOUND_BOOK } from './outputs.mjs';
import { EDITOR_LOAD, newBookWindow, openBook, pane, panel, toastSays } from './setup.mjs';
import { qrScreens, qrShare } from './qr-share.mjs';
import { shareMenu } from './share-menu.mjs';

/** A name of this run (the books stay online in the test database from one run to the next). */
const NAME = `pipo-en-foret-${Date.now().toString(36)}`;
const HUGO_BOOK = 'Le nuage de Hugo';
/** The slug of SOUND_BOOK (outputs.mjs): its files' names. */
const SOUND_SLUG = 'pipo-en-foret';
const verdict = win => win.locator('.mph-pub-verdict');

/** The window on « Publier en ligne » for the book `title`. */
async function publishing(f, title) {
  const win = await openFinish(f, title);
  await win.getByRole('button', { name: 'Suivant' }).click();
  await chooseOutput(win, 'Publier en ligne');
  return win;
}

/** The name typed in the address field, its verdict waited for. */
async function typeName(win, name, says) {
  await win.getByRole('textbox', { name: 'Nom de l’adresse' }).fill(name);
  return until(async () => (await verdict(win).innerText()).includes(says), 10000);
}

/** The address opened by a browser that has no extension: its status, title, Open Graph and reader. */
async function visit(url) {
  const browser = await chromium.launch({ args: SOFT_GL });
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const res = await page.goto(url);
  const seen = {
    status: res?.status() ?? 0,
    title: await page.title(),
    text: await page.locator('body').innerText(),
    og: await page.locator('meta[property="og:image"]').count(),
    canvas: res?.status() === 200 && (await until(async () => (await page.locator('canvas').count()) > 0, 20000)),
    errors,
  };
  if (seen.canvas) {
    await page.goto(`${url}?test=1`);
    if (await until(() => page.evaluate(() => Boolean(window.__MPH_TEST__)), 20000)) {
      await endpaperReturn(page, 'book publish: the published reader');
      await clickTurns(page, 'book publish: the published reader');
    } else check(false, 'book publish: the published reader in its test mode');
  }
  await browser.close();
  return seen;
}

/** Léa's book card in Hugo's chat (a message of kind `book`, written by the server): its cover loaded from the books'
 *  origin, its title, author and pages, its end; « Lire » opens the chat's link menu (closed again). */
async function cardForHugo(frame, url, page) {
  const line = frame.locator('.msg.has-book').last();
  check(await until(async () => (await line.count()) === 1, 8000), "book publish: Léa's book card in Hugo's chat");
  const card = line.locator('.bk-chat-card');
  const text = (await card.innerText()).replace(/\s+/g, ' ');
  const cover = line.locator('img.bk-chat-cover');
  const loaded = await until(
    async () => (await cover.count()) === 1 && (await cover.evaluate(i => i.complete && i.naturalWidth > 0)),
    10000,
  );
  check(
    text.includes(SOUND_BOOK) && / · \d+ pages/.test(text) && /En ligne jusqu’au /.test(text),
    `book publish: Hugo's card — its title, « auteur · N pages », its end (« ${text} »)`,
  );
  const src = loaded ? await cover.getAttribute('src') : null;
  check(
    loaded && src.startsWith(`${url}cover.webp?v=`),
    `book publish: the card's cover loaded from the books' origin (${src})`,
  );
  await shot(page, '96-book-card-hugo-780-light');
  await line.getByRole('button', { name: 'Lire' }).click();
  const menu = frame.getByRole('menu', { name: 'Ouvrir le lien' });
  check(
    (await until(async () => (await menu.count()) === 1, 4000)) &&
      (await menu.getByRole('menuitem', { name: /navigateur intégré/ }).count()) === 1 &&
      (await menu.getByRole('menuitem', { name: /nouvel onglet/ }).count()) === 1,
    'book publish: « Lire » opens the link menu — the Navigateur or a new tab',
  );
  await shot(page, '96-book-card-menu-780-light');
  await page.keyboard.press('Escape');
  check(await until(async () => (await menu.count()) === 0, 4000), 'book publish: the link menu closed again');
  return line;
}

async function screens(L, title) {
  for (const colors of ['light', 'dark'])
    for (const w of [360, 780]) {
      const p = await panel(L, { w, h: 620, colors });
      await openBook(p.frame);
      const win = await publishing(p.frame, title);
      await shot(p.page, `96-book-publish-online-${w}-${colors}`);
      await qrScreens(p, win, `${w}-${colors}`);
      await p.page.close();
    }
}

/** Léa (`L`) and Hugo (`H`, another account), both entered in the room. */
export async function publish(L, H) {
  let p = await panel(L, { w: 780, h: 720 });
  let f = p.frame;
  await openBook(f);
  let win = await publishing(f, SOUND_BOOK);
  check(
    await typeName(win, NAME, 'Libre'),
    `book publish: the name « ${NAME} » checked as typed — « Libre » (${await verdict(win).innerText()})`,
  );
  await shot(p.page, '96-book-publish-name-780-light');
  await win.getByRole('button', { name: 'Publier', exact: true }).click();
  const address = win.getByRole('textbox', { name: 'Adresse du livre' });
  check(await until(async () => (await address.count()) === 1, 120000), 'book publish: published — its link shown');
  const url = await address.inputValue();
  check(
    url.includes(`/${NAME}`) && (await win.getByRole('img', { name: 'Code QR du livre' }).count()) === 1,
    `book publish: the address ${url}, its QR code beside it`,
  );
  check(
    url === `${BOOKS_URL}/${NAME}/` && !url.startsWith(SERVER),
    `book publish: the link on the books' origin (BOOKS_PUBLIC_URL ${BOOKS_URL}), never the server's (${SERVER}) — ${url}`,
  );
  await shot(p.page, '96-book-publish-done-780-light');
  await qrShare(p, win, SOUND_SLUG);
  await win.getByRole('button', { name: 'Envoyer le lien dans le chat' }).click();
  check(
    await toastSays(f, 'Lien envoyé dans le chat'),
    'book publish: « Envoyer le lien dans le chat » — « Lien envoyé »',
  );
  const field = f.locator('[data-name="text"]');
  const typed = (await field.count()) ? await fieldValue(field).catch(() => '') : '';
  check(!typed.includes(url), `book publish: the link sent, not left in Léa's chat field (« ${typed} »)`);

  const seen = await visit(url);
  check(
    seen.status === 200 && seen.title.includes(SOUND_BOOK) && seen.og === 1 && seen.canvas && !seen.errors.length,
    `book publish: a browser without the extension opens ${url} — « ${seen.title} », og:image, the reader's canvas (${seen.status}; ${seen.errors.join(' | ') || 'no error'})`,
  );
  await shareMenu(url);

  const h = await panel(H, { w: 780, h: 720 });
  await cardForHugo(h.frame, url, h.page);
  await openBook(h.frame);
  // his first book (the form sent from its title: the window is taller than the panel)
  const created = await newBookWindow(h.frame);
  await created.getByRole('textbox', { name: /^Titre/ }).fill(HUGO_BOOK);
  await created.getByRole('textbox', { name: /^Titre/ }).press('Enter');
  await pane(h.frame).locator('.mph-studio .draw-editor').waitFor({ timeout: EDITOR_LOAD });
  const hw = await publishing(h.frame, HUGO_BOOK);
  check(
    await typeName(hw, NAME, 'Déjà pris'),
    `book publish: Hugo, another account — « ${NAME} » taken (${await verdict(hw).innerText()})`,
  );
  check(
    (await hw.getByRole('button', { name: 'Publier', exact: true }).getAttribute('aria-disabled')) === 'true',
    'book publish: Hugo cannot publish under a name taken',
  );

  // Hugo's chat in a panel of its own (his first one shows his book): his card seen to turn offline there
  const watch = await panel(H, { w: 780, h: 720 });
  if (
    await watch.frame
      .locator('.app-rail')
      .getByRole('button', { name: /^Salon/ })
      .count()
  )
    await toRoom(watch.frame);
  const hugosCard = watch.frame.locator('.msg.has-book').last();
  check(
    await until(async () => (await hugosCard.locator('img.bk-chat-cover').count()) === 1, 8000),
    "book publish: Léa's card online in Hugo's other panel",
  );
  // the book open in one panel at a time (another one reads it only): this one closed while the screens are taken
  await p.page.close();
  await screens(L, SOUND_BOOK);
  p = await panel(L, { w: 780, h: 720 });
  f = p.frame;
  await openBook(f);
  win = await publishing(f, SOUND_BOOK);
  await win.getByRole('button', { name: 'Retirer…' }).first().click();
  const confirm = f.getByRole('alertdialog', { name: 'Retirer ce livre ?' });
  const warned = await confirm.innerText();
  check(
    warned.includes('Le lien ne marchera plus. Les aperçus déjà envoyés dans d’autres applications peuvent y rester.'),
    `book publish: « Retirer… » says the previews sent elsewhere may stay (« ${warned.replace(/\s+/g, ' ')} »)`,
  );
  await confirm.getByRole('button', { name: 'Retirer', exact: true }).click();
  check(
    await until(async () => /Hors ligne depuis/.test(await win.innerText()), 15000),
    'book publish: « Retirer… » — offline, « Publier de nouveau » under the same name',
  );
  await shot(p.page, '96-book-publish-removed-780-light');
  check(
    await until(
      async () =>
        (await hugosCard.locator('.bk-chat-card.is-offline').count()) === 1 &&
        (await hugosCard.locator('img').count()) === 0 &&
        (await hugosCard.getByRole('button').count()) === 0 &&
        (await hugosCard.innerText()).includes('Ce livre n’est plus en ligne.'),
      15000,
    ),
    "book publish: « Retirer… » — Hugo's card offline at once, no reload: no cover, nothing to open nor copy",
  );
  await shot(watch.page, '96-book-card-offline-780-light');
  await watch.page.close();
  const gone = await visit(url);
  check(
    gone.status === 404 && /n.est plus en ligne/.test(gone.text),
    `book publish: the address after « Retirer » — ${gone.status}, « ${gone.text.split('\n')[0]} »`,
  );
  await hw.getByRole('button', { name: 'Fermer' }).first().click();
  check(
    await typeName(await publishing(h.frame, HUGO_BOOK), NAME, 'Libre'),
    'book publish: the name free again — « Libre » for Hugo',
  );
  await p.page.close();
  await h.page.close();
}
