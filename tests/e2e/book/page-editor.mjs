// The page's editor (openspec add-book-app, « L'éditeur de page est le Dessin au profil livre », « Mode texte riche »,
// « Insérer », « Contrôle d'impression »), at 780 and 360 px: the theme button, the Texte riche's bar on the same glass
// as the drawing's, both switched together; « Insérer »: an image covering the page, the room's stickers (none: how to
// add some), an emoji at the centre; a background picture whose print alert (the Page tab's line opening the Impression
// tab) has its fix, applied; the page written, reopened with its layers. The shots `R1-*`.
import { check, shot, until } from '../lib.mjs';
import { png } from '../page.mjs';
import { create, newBookWindow, openBook, pane, panel } from './setup.mjs';

export const TITLE = 'Mon imagier';

export const editor = app => app.locator('.mph-studio .draw-editor');
const toneOf = app => editor(app).getAttribute('data-glass');
const themeButton = app => app.getByRole('button', { name: /^Interface (sombre|givrée) — passer/ });
/** The number of the page open (« Page 2 / 14 », « 2 / 14 » when narrow). */
const pageOpen = async app => Number((await app.getByTitle('Toutes les pages').innerText()).match(/\d+/)?.[0]);
const saved = app => until(async () => (await app.locator('.mph-save').innerText()) === 'Enregistré', 20000);
/** The page's layers, by the layers' count (« 2/10 »: in its panel, its folded title or its pill). */
const layerCount = async app => Number((await app.locator('.draw-count').first().innerText()).split('/')[0]);

/** A tool of the column, or of its « Plus d'outils » when the column has no room for it. */
export async function chooseTool(f, app, label) {
  const button = app.getByRole('button', { name: new RegExp(`^${label} \\(`) });
  if (await button.isVisible().catch(() => false)) return button.click();
  await app.getByRole('button', { name: 'Plus d’outils' }).click();
  await f.getByRole('menuitem', { name: new RegExp(`^${label}`) }).click();
}

/** The app's home, from a book's studio when the app reopened on one. */
export async function home(app) {
  if (await app.locator('.mph-studio').count()) await app.getByRole('button', { name: 'Retour' }).first().click();
  await app.locator('.mph-home').waitFor({ timeout: 15000 });
}

/** The editor's tone set to `tone` by its button (from wherever it is). */
export async function setTone(app, tone) {
  if ((await toneOf(app)) !== tone) await themeButton(app).click();
  return until(async () => (await toneOf(app)) === tone);
}

/** The theme: the button, both tones, the Texte riche's bar on the same glass, switched with the drawing's. */
async function theme(p, app, w) {
  check(await themeButton(app).isVisible(), `book page editor (${w} px): the theme button, as in the Dessin`);
  await setTone(app, 'dark');
  await shot(p.page, `R1-03-page-dark-${w}`);
  check(await setTone(app, 'frost'), `book page editor (${w} px): the theme button — the frosted interface`);
  await shot(p.page, `R1-03-page-light-${w}`);

  // a text page, written at once: its bar on the editor's glass, in its tone
  await app
    .getByRole('button', { name: /^(Page|Ajouter une page)$/ })
    .first()
    .click();
  await p.frame.getByRole('menuitem', { name: 'Page texte' }).first().click();
  const bar = app.locator('.draw-rich-tools .rt-tools');
  await bar.waitFor({ timeout: 10000 });
  const glassOf = () => bar.evaluate(el => [el.classList.contains('glass'), el.closest('[data-glass]')?.dataset.glass]);
  check(
    JSON.stringify(await glassOf()) === '[true,"frost"]',
    `book page editor (${w} px): the Texte riche’s bar on the editor’s glass, frosted with it`,
  );
  await shot(p.page, `R1-03-rich-light-${w}`);
  await themeButton(app).click();
  check(
    await until(async () => JSON.stringify(await glassOf()) === '[true,"dark"]'),
    `book page editor (${w} px): the theme button while writing — the text’s bar and the drawing’s, dark together`,
  );
  await shot(p.page, `R1-03-rich-dark-${w}`);
  await app.getByRole('button', { name: 'Terminé' }).click();
  await until(async () => (await app.locator('.draw-rich-box').count()) === 0, 8000);
}

/** « Insérer »: an image covering the page, the stickers (none in this room), an emoji at the centre. */
async function insert(p, app, w) {
  const f = p.frame;
  await setTone(app, 'frost');
  await chooseTool(f, app, 'Insérer');
  const options = app.getByRole('group', { name: 'Réglages : Insérer' });
  await options.waitFor();
  const names = await options
    .getByRole('button')
    .evaluateAll(bs => bs.map(b => b.getAttribute('aria-label') ?? b.innerText.trim()));
  check(
    JSON.stringify(names) === '["Image","Sticker","Emoji"]',
    `book page editor (${w} px): « Insérer » offers an image, a sticker, an emoji (${names.join(', ')})`,
  );
  const before = await layerCount(app);
  await app.getByLabel('Image à insérer').setInputFiles({
    name: 'paysage.png',
    mimeType: 'image/png',
    buffer: await png(f, 900, 400, '#2a9d8f'),
  });
  check(
    await until(async () => (await layerCount(app)) === before + 1, 10000),
    `book page editor (${w} px): « Insérer › Image » — a new layer`,
  );
  await shot(p.page, `R1-08-image-light-${w}`);

  await options.getByRole('button', { name: 'Sticker' }).click();
  const none = f.getByText(/Aucun sticker pour l’instant/);
  check(
    await until(async () => (await none.count()) === 1),
    `book page editor (${w} px): « Sticker » — the room’s stickers (none here: how to add some)`,
  );
  await shot(p.page, `R1-08-stickers-light-${w}`);
  await p.page.keyboard.press('Escape');

  await options.getByRole('button', { name: 'Emoji' }).click();
  const pop = f.locator('.emoji-pop:not([hidden])');
  const emoji = pop.locator('button.emoji[aria-label^="🦊,"]').first();
  await pop.locator('input[type="search"]').fill('renard');
  await emoji.waitFor({ timeout: 10000 });
  await shot(p.page, `R1-08-emoji-picker-light-${w}`);
  await emoji.click();
  check(
    await until(async () => (await layerCount(app)) === before + 2, 10000),
    `book page editor (${w} px): « Insérer › Emoji » — a new layer at the centre, chosen`,
  );
  await shot(p.page, `R1-08-emoji-light-${w}`);
  await setTone(app, 'dark');
  await shot(p.page, `R1-08-emoji-dark-${w}`);
}

/** A background picture too small for the print: its alert has its fix, which leaves no such alert. */
async function background(p, app, w) {
  const f = p.frame;
  await app.getByRole('button', { name: 'Propriétés' }).click();
  const props = app.locator('.mph-props.is-open, .mph-props.is-column').first();
  await props.waitFor();
  const [chooser] = await Promise.all([
    p.page.waitForEvent('filechooser'),
    props.getByRole('button', { name: 'Image de fond' }).click(),
  ]);
  await chooser.setFiles({ name: 'ciel.png', mimeType: 'image/png', buffer: await png(f, 800, 600, '#457b9d') });
  // the Page tab's line leads to the Impression tab, where the alerts are
  const line = props.getByRole('button', { name: /^Impression : \d+ alertes? à vérifier/ });
  check(
    await until(async () => (await line.count()) === 1, 10000),
    `book page editor (${w} px): the Page tab says « Impression : … à vérifier »`,
  );
  await line.click();
  const alert = props.locator('.mph-print-alert', { hasText: '« Fond »' });
  const fix = alert.getByRole('button', { name: 'Réduire l’image' });
  check(
    await until(async () => (await fix.count()) === 1, 10000),
    `book page editor (${w} px): the background’s print alert has its fix, as an image’s (« Réduire l’image »)`,
  );
  await alert.scrollIntoViewIfNeeded();
  await shot(p.page, `R1-09-background-fix-light-${w}`);
  await fix.click();
  check(
    await until(async () => (await alert.count()) === 0, 8000),
    `book page editor (${w} px): « Réduire l’image » on the background — no alert left for it`,
  );
  await shot(p.page, `R1-09-background-fixed-light-${w}`);
  await props.getByRole('button', { name: 'Fermer' }).first().click();
}

export async function pageEditor(L) {
  const left = new Map();
  for (const { w, h } of [
    { w: 780, h: 620 },
    { w: 360, h: 640 },
  ]) {
    const p = await panel(L, { w, h });
    await openBook(p.frame);
    const app = pane(p.frame);
    await home(app);
    if (w === 780) await create(p.frame, await newBookWindow(p.frame), TITLE, 'Carré');
    else await app.locator('.mph-book-open', { hasText: TITLE }).first().click();
    await editor(app).waitFor({ timeout: 20000 });
    await p.page.mouse.move(5, 5);
    await theme(p, app, w);
    await insert(p, app, w);
    if (w === 780) await background(p, app, w);
    // written before the panel closes (a picture's write takes a moment)
    check(await saved(app), `book page editor (${w} px): the page written — « Enregistré »`);
    left.set(await pageOpen(app), await layerCount(app));
    await app.getByRole('button', { name: 'Retour' }).click();
    await app.locator('.mph-home').waitFor({ timeout: 15000 });
    await p.page.close();
  }
  // the dark theme of the panel: the editor keeps its own tone, its button the same
  const d = await panel(L, { w: 780, h: 620, colors: 'dark' });
  await openBook(d.frame);
  const app = pane(d.frame);
  await home(app);
  await app.locator('.mph-book-open', { hasText: TITLE }).first().click();
  await editor(app).waitFor({ timeout: 20000 });
  const page = await pageOpen(app);
  check(
    await until(async () => (await layerCount(app)) === left.get(page), 10000),
    `book page editor: page ${page} reopened — its ${left.get(page)} layers kept (the pictures inserted, the background)`,
  );
  await d.page.mouse.move(5, 5);
  await setTone(app, 'frost');
  await shot(d.page, 'R1-03-page-light-780-app-dark');
  await setTone(app, 'dark');
  await shot(d.page, 'R1-03-page-dark-780-app-dark');
  await d.page.close();
}
