// The Texte riche app (openspec: add-richtext-app). A (Léa) opens it from the launcher, writes a title, a heading
// (`# `), bold (Ctrl+B: its tool pressed), a list (`- `), a checklist (`[] `), a mention of Hugo (`@Hu`, the
// suggestion taken) and an image (its bar: « Petite », centred); « Aperçu » shows it read-only; « Envoyer dans le
// chat ». B (Hugo) sees the card (title, « Texte riche · N caractères · 1 image », the first lines, the thumbnail),
// marked as mentioning him; « Lire en entier »: the reader, the checkbox read-only. A edits it from the card (« Modifier
// · encore 15 min »: the banner), saves: B's card says « (modifié à … ») live. Past 10 000 characters: the counter red,
// the excess marked, « Envoyer » greyed with its reason; « Effacer » asks first. 360 px: the tools, the page and the
// footer inside the panel. Light and dark. Run after stickersApp() (no app open).
import { check, shot, shown, until } from '../lib.mjs';
import { inside, png, scheme } from './helpers.mjs';

export const pane = f => f.locator('.app-pane[data-app="text"]');
export const toast = (f, text) =>
  until(async () => (await f.locator('.toast-text', { hasText: text }).count()) > 0, 8000);
export async function both(p, name) {
  await shot(p.page, name);
  await scheme(p, 'dark');
  await shot(p.page, `${name}-dark`);
  await scheme(p, 'light');
}
/** Opens the app from the launcher. */
export async function launch(f) {
  await f.locator('.app-rail').getByRole('button', { name: 'Applications', exact: true }).click();
  await f.locator('.launcher').getByRole('button', { name: 'Texte riche', exact: true }).click();
  await pane(f).locator('.rt-app').waitFor({ timeout: 15000 });
}
/** Back to the room's chat. */
const toRoom = f => f.locator('.app-rail').getByRole('button', { name: 'Salon', exact: true }).click();
/** A text pasted into the editor (the clipboard as a paste event carries it). */
const paste = (f, text) =>
  f.locator('.rt-editor').evaluate((el, text) => {
    const data = new DataTransfer();
    data.setData('text/plain', text);
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, text);

export async function richtextApp({ A, a, b }) {
  const f = a.frame,
    app = pane(f),
    ed = app.locator('.rt-editor');
  await launch(f);
  check(
    (await app.getByRole('toolbar', { name: 'Mise en forme' }).getAttribute('aria-orientation')) === 'vertical' &&
      (await app.getByPlaceholder('Titre (facultatif)').count()) === 1 &&
      /Brouillon gardé sur cet appareil/.test(await app.locator('.rt-foot').textContent()),
    'richtext: the vertical tools, « Titre (facultatif) », « Brouillon gardé sur cet appareil »',
  );

  // ---- the document written
  await app.getByPlaceholder('Titre (facultatif)').fill('Règles de la soirée');
  await ed.click();
  await ed.pressSequentially('# Programme');
  await ed.press('Enter');
  await ed.pressSequentially('Ce soir on joue ');
  await ed.press('Control+b');
  await ed.pressSequentially('au tarot');
  const bold = app.getByRole('button', { name: 'Gras · Ctrl+B' });
  check(
    (await until(async () => (await bold.getAttribute('aria-pressed')) === 'true')) &&
      (await ed.locator('h1', { hasText: 'Programme' }).count()) === 1,
    'richtext: `# ` makes a heading; Ctrl+B bolds, its tool pressed at the caret',
  );
  await ed.press('Control+b');
  await ed.pressSequentially(' avec ');
  await ed.pressSequentially('@Hu');
  const sugg = f.locator('.emoji-suggest li').first();
  await until(async () => ((await sugg.textContent().catch(() => '')) ?? '').includes('@Hugo'));
  await ed.press('Enter');
  check(
    await until(async () => (await ed.locator('[data-mention]', { hasText: '@Hugo' }).count()) === 1),
    'richtext: `@Hu` suggests Hugo, Entrée makes the mention',
  );
  await ed.pressSequentially('.');
  await ed.press('Enter');
  await ed.pressSequentially('- les cartes');
  await ed.press('Enter');
  await ed.pressSequentially('les jetons');
  await ed.press('Enter');
  await ed.press('Enter');
  await ed.pressSequentially('[] apporter à boire');
  check(
    (await ed.locator('.rt-ul li').count()) === 2 && (await ed.locator('.rt-tasks li').count()) === 1,
    'richtext: `- ` makes a list, `[] ` a checklist',
  );
  await ed.press('Enter');
  await ed.press('Enter');
  await app
    .locator('.rt-tools input[type="file"]')
    .setInputFiles({ name: 'table.png', mimeType: 'image/png', buffer: await png(f, 640, 400, '#2a9d8f') });
  const media = ed.locator('.rt-media[data-media="image"]');
  check(
    (await until(async () => (await media.count()) === 1, 10000)) &&
      (await until(async () => (await media.locator('.rt-media-busy').count()) === 0, 15000)),
    'richtext: an image chosen goes in the document, uploaded',
  );
  await media.locator('img').click();
  const bar = media.locator('.rt-media-bar');
  await bar.waitFor();
  await bar.getByRole('button', { name: 'Petite' }).click();
  await bar.getByRole('button', { name: 'Centrer' }).click();
  check(
    (await until(async () => (await media.getAttribute('class')).includes('size-s'))) &&
      (await media.getAttribute('class')).includes('align-center') &&
      (await bar.getByRole('button', { name: 'Centrer' }).getAttribute('aria-pressed')) === 'true',
    'richtext: the media selected shows its bar: « Petite », « Centrer » pressed',
  );
  await both(a, '48a-richtext-editor');
  check(/caractères/.test(await app.locator('.rt-count').textContent()), 'richtext: the counter in the footer');

  // ---- the preview, read only
  await app.getByRole('button', { name: 'Aperçu' }).click();
  const reader = f.locator('.rt-reader');
  await reader.waitFor();
  await shown(f, '.rt-reader');
  check(
    (await reader.locator('.rt-title', { hasText: 'Règles de la soirée' }).count()) === 1 &&
      (await reader.locator('[contenteditable="true"]').count()) === 0 &&
      (await reader.getByRole('button', { name: 'Continuer à écrire' }).count()) === 1,
    'richtext: « Aperçu » shows the document as the room will read it, read only',
  );
  await both(a, '48b-richtext-preview');
  await reader.getByRole('button', { name: 'Continuer à écrire' }).click();
  await until(async () => (await reader.count()) === 0);

  // ---- sent
  await app.getByRole('button', { name: 'Envoyer dans le chat' }).click();
  check(await toast(f, 'Document envoyé dans le chat'), 'richtext: sent, a word says it can be edited 15 minutes');
  check(await until(async () => !/tarot/.test(await ed.textContent())), 'richtext: the draft is cleared once sent');
  const card = b.frame.locator('.msg.has-doc').last();
  check(
    (await until(async () => (await card.count()) === 1, 10000)) &&
      (await card.locator('.rt-card-title').textContent()) === 'Règles de la soirée' &&
      /^Texte riche · \d+ caractères · 1 image$/.test(await card.locator('.rt-card-meta').textContent()) &&
      (await card.locator('.rt-thumb').count()) === 1 &&
      (await card.getAttribute('class')).includes('is-mention'),
    'richtext: B sees the card (title, summary, thumbnail), marked as mentioning him',
  );
  await card.scrollIntoViewIfNeeded();
  await both(b, '48c-richtext-card');

  // ---- read in full
  await card.getByRole('button', { name: 'Lire en entier' }).click();
  const read = b.frame.locator('.rt-reader');
  await read.waitFor();
  await shown(b.frame, '.rt-reader');
  check(
    (await read.locator('.rt-task input[type="checkbox"]').isDisabled()) &&
      (await read.locator('.rt-h1', { hasText: 'Programme' }).count()) === 1 &&
      (await read.getByRole('button', { name: 'Répondre' }).count()) === 1,
    'richtext: « Lire en entier »: the whole document, its checkbox read only, « Répondre »',
  );
  await both(b, '48d-richtext-reader');
  await read.getByRole('button', { name: 'Fermer' }).click();
  await until(async () => (await read.count()) === 0);

  // ---- edited by its author
  await toRoom(f);
  const mine = f.locator('.msg.has-doc').last();
  await mine.getByRole('button', { name: /^Modifier · encore 1[45] min$/ }).click();
  const banner = app.locator('.rt-banner');
  check(
    (await until(async () => (await banner.count()) === 1, 8000)) &&
      /Modifier le document envoyé/.test(await banner.textContent()) &&
      (await until(async () => /au tarot/.test(await ed.textContent()))),
    'richtext: « Modifier » opens the app on the document sent, its banner',
  );
  await ed.locator('.rt-tasks').click();
  await ed.press('End');
  await ed.pressSequentially(' et des chips');
  await both(a, '48e-richtext-edit');
  await banner.getByRole('button', { name: 'Enregistrer' }).click();
  check(await toast(f, 'Document modifié'), 'richtext: saved');
  check(
    (await until(async () => /\(modifié à/.test(await card.locator('.rt-card-meta').textContent()), 8000)) &&
      (await until(async () => (await banner.count()) === 0)),
    'richtext: B’s card says « (modifié à …) » live; the banner gone, the draft back',
  );

  // ---- past 10 000 characters
  await ed.click();
  await paste(f, 'Lorem ipsum dolor sit amet. '.repeat(362));
  const send = app.getByRole('button', { name: 'Envoyer dans le chat' });
  check(
    (await until(async () => (await app.locator('.rt-count.is-over').count()) === 1)) &&
      (await ed.locator('.rt-over').count()) > 0 &&
      (await send.getAttribute('aria-disabled')) === 'true' &&
      /dépasse 10.000 caractères/.test(await send.getAttribute('data-tip')),
    'richtext: past 10 000 characters, the counter red, the excess marked, « Envoyer » greyed with its reason',
  );
  await both(a, '48f-richtext-over');
  await app.getByRole('button', { name: 'Effacer' }).click();
  await f.getByRole('alertdialog').getByRole('button', { name: 'Effacer' }).click();
  check(
    await until(async () => (await app.locator('.rt-count').textContent()) === '0 caractère'),
    'richtext: « Effacer » asks first, then empties the draft',
  );

  // ---- 360 px
  const small = await A.open({ w: 360, h: 620 });
  const s = small.frame;
  await pane(s).locator('.rt-app').waitFor({ timeout: 15000 });
  await pane(s).locator('.rt-editor').click();
  await pane(s).locator('.rt-editor').pressSequentially('Un mot de 360 px');
  check(
    (await inside(pane(s).locator('.rt-tools'))) &&
      (await inside(pane(s).getByRole('button', { name: 'Envoyer dans le chat' }))) &&
      (await s.evaluate(() => document.documentElement.scrollWidth <= innerWidth)),
    'richtext: at 360 px the tools, the page and the footer fit the panel',
  );
  await both(small, '48g-richtext-360');
  await small.page.close();
  await a.page.bringToFront();

  // left as found: the app closed (its draft with it), the Salon shown
  await f.locator('.app-rail').getByRole('button', { name: 'Fermer Texte riche' }).click();
  await f.locator('.modal.apps-confirm').getByRole('button', { name: 'Fermer', exact: true }).click();
  await until(async () => (await pane(f).count()) === 0);
}
