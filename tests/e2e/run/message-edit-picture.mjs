// Editing a picture's message (openspec: add-message-edit, « Retirer l'image de son message »): A (Léa) sends a picture
// without text by mistake, Hugo replies to it; within the 5 minutes, A's pencil on it; the edit bar shows the picture
// and « Retirer l'image »; the « + » adds emoji only (Fichier, Sticker, GIF disabled, the tooltip saying why, over the
// menu; Emoji opens its window); taken off — an empty picture, the arrow « Remettre l'image » in the same corner, the
// bar's ✕ in view —, put back, then taken off again and sent: B sees « Image retirée (modifié à …) »
// in its place, and his reply's quote says « Image retirée »; nothing left to edit. Captures, 360 px included.
import { check, shot, until } from '../lib.mjs';
import { chooseFile, png, say, tipSaying } from './helpers.mjs';
import { fieldValue } from '../field.mjs';

const text = loc => loc.textContent().catch(() => '');
const pencil = m => m.locator('.react-bar .react-edit');
const PLUS = '[aria-label="Fichier, sticker, GIF, emoji"]';
const ONLY_EMOJI = /^Pendant une modification, seuls les emoji s'ajoutent/;

async function hasPencil(m) {
  await m.locator('.msg-body').hover();
  return (await pencil(m).count()) === 1 && (await pencil(m).isVisible());
}

export async function editPicture({ B, a, b, narrow }) {
  const field = a.frame.locator('[data-name="text"]');
  await field.fill('');
  await chooseFile(a.frame, 'erreur.png', await png(a.frame, 600, 400, '#e76f51'));
  await a.frame.getByRole('button', { name: /^Image/ }).click();
  await until(async () => (await a.frame.locator('.attach-bar img').count()) === 1);
  await field.press('Enter'); // the picture alone
  const picAtB = b.frame.locator('.msg:has(img.msg-image)').last();
  check(await until(async () => (await picAtB.count()) === 1, 8000), 'edit picture: Hugo gets Léa’s picture');
  const id = await picAtB.getAttribute('data-msg');
  const atA = a.frame.locator(`.msg[data-msg="${id}"]`),
    atB = b.frame.locator(`.msg[data-msg="${id}"]`);

  // ---- Hugo replies to it: his quote says it is an image
  await atB.locator('.msg-body').hover();
  await atB.locator('.react-reply').click();
  await say(b.frame, 'c’est quoi ?');
  const quoteAtB = b.frame.locator('.msg.is-reply', { hasText: 'c’est quoi' }).last().locator('.reply-quote');
  check(await until(async () => (await text(quoteAtB)).includes('Image')), 'edit picture: Hugo’s reply quotes it');

  // ---- the pencil on a picture without text; the edit bar shows it, with « Retirer l'image »
  check(await until(() => hasPencil(atA)), 'edit picture: the pencil on a picture without text');
  await pencil(atA).click();
  const bar = a.frame.locator('.edit-bar');
  const take = bar.getByRole('button', { name: "Retirer l'image" });
  check(
    (await until(async () => (await bar.locator('.edit-thumb img').count()) === 1)) &&
      (await take.count()) === 1 &&
      (await fieldValue(field)) === '',
    'edit picture: the edit bar shows the picture and « Retirer l’image », the field empty',
  );

  await shot(a.page, '02w-edit-picture-bar');

  // ---- the « + »: Emoji only, the others disabled with the reason in the library's tooltip
  await a.frame.locator(PLUS).click();
  const item = name => a.frame.getByRole('menuitem', { name });
  const disabled = await Promise.all(['Fichier', 'Sticker', 'GIF'].map(n => item(n).getAttribute('aria-disabled')));
  check(
    disabled.every(d => d === 'true') && (await item('Emoji').getAttribute('aria-disabled')) === null,
    'edit picture: the « + » while editing — Emoji active, Fichier / Sticker / GIF disabled',
  );
  await item('Fichier').hover();
  const tip = await tipSaying(a.frame, t => ONLY_EMOJI.test(t));
  check(!!tip?.inside, `edit picture: the disabled entries say why (« ${tip?.text} »)`);
  check(!!tip?.over, 'edit picture: the tooltip drawn over the « + » menu, readable');
  await shot(a.page, '02w-edit-plus-emoji-only');
  await item('Sticker').click({ force: true }); // a real click: Playwright waits for nothing (aria-disabled)
  check(
    (await a.frame.locator('.chat-panel.stickers').count()) === 0 && (await bar.count()) === 1,
    'edit picture: a disabled entry does nothing, the edit goes on',
  );
  if ((await item('Emoji').count()) === 0) await a.frame.locator(PLUS).click();
  await item('Emoji').click();
  const pop = a.frame.locator('.emoji-pop:not([hidden])');
  check(await until(async () => (await pop.count()) === 1, 8000), 'edit picture: Emoji opens the emoji window');
  await a.page.keyboard.press('Escape');
  check(
    (await until(async () => (await pop.count()) === 0)) && (await bar.count()) === 1,
    'edit picture: Échap closes the emoji window, the edit stays',
  );

  // ---- taken off: an empty picture, the arrow back in the same corner (its name in the tooltip), the bar's ✕ still in
  // the panel, the players' drawer open; put back, taken off again, sent
  await take.click();
  const back = bar.getByRole('button', { name: "Remettre l'image" });
  const cancel = bar.getByRole('button', { name: 'Annuler la modification' });
  const fits = () =>
    bar.evaluate(el => {
      const r = el.getBoundingClientRect(),
        x = el.querySelector('[aria-label="Annuler la modification"]').getBoundingClientRect();
      return el.scrollWidth <= el.clientWidth && x.left >= r.left && x.right <= r.right && x.right <= innerWidth;
    });
  check(
    (await until(async () => (await back.count()) === 1)) &&
      (await bar.locator('.edit-thumb.is-removed').count()) === 1 &&
      (await bar.locator('.edit-thumb img').count()) === 0 &&
      (await cancel.isVisible()) &&
      (await fits()) &&
      (await atB.locator('img.msg-image').count()) === 1,
    'edit picture: an empty picture and « Remettre l’image » in its corner, the bar’s ✕ in view, nothing sent yet',
  );
  await back.hover();
  const backTip = await tipSaying(a.frame, t => t === "Remettre l'image");
  check(!!backTip?.over, 'edit picture: « Remettre l’image » in the tooltip');
  await shot(a.page, '02x-edit-picture-removed');
  await back.click();
  check(await until(async () => (await take.count()) === 1), 'edit picture: the arrow puts it back');
  await take.click();
  await field.press('Enter');
  check(await until(async () => (await bar.count()) === 0), 'edit picture: sent, the edit bar gone');

  // ---- B: « Image retirée (modifié à …) » in its place, the quote follows; nothing left to edit at A
  const line = atB.locator('.msg-removed');
  check(
    await until(async () => /^Image retirée \(modifié à \d\d:\d\d/.test(await text(line)), 8000),
    `edit picture: Hugo sees « ${await text(line)} » in its place`,
  );
  check((await atB.locator('img').count()) === 0, 'edit picture: the picture gone at Hugo');
  check(
    await until(async () => (await text(quoteAtB)) === 'Image retirée', 8000),
    'edit picture: Hugo’s reply quotes « Image retirée »',
  );
  check(
    (await until(async () => (await atA.locator('.msg-removed').count()) === 1)) && !(await hasPencil(atA)),
    'edit picture: at Léa too, and no pencil any more',
  );
  await shot(a.page, '02y-edit-picture-gone');
  await shot(b.page, '02y-edit-picture-gone-dark');
  await narrow(B, b, '02y-edit-picture-gone', small =>
    until(async () => (await small.frame.locator(`.msg[data-msg="${id}"] .msg-removed`).count()) === 1),
  );
}
