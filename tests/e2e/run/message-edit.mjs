// Editing my message (openspec: add-message-edit): A (Léa) sends a message with a typo, its bar has « Modifier » right
// of « Répondre » (none on Hugo's messages, at A; none on A's, at B); the pencil puts the field in edit mode — the bar
// above it, the field holding the text, the draft set aside and back after —; B sees the new text, « (modifié à …) »
// with its full date in the library's tooltip. B replies; A edits again adding « @Hugo »: B sees the message marked as
// mentioning him and the reply's quote with the new text. The keyboard reaches the pencil. A's clock 5 minutes ahead:
// the pencil goes, live (the server's refusal past 5 minutes is in apps/server/test/message-edit.test.ts). Captures at
// the usual width and at 360 px, light and dark. ↑ in the empty field edits A's last message (like Slack or Discord);
// 5 minutes later, ↑ opens nothing.
import { check, shot, until } from '../lib.mjs';
import { closeSmall, say, scheme, smallPanel, tipSaying } from './helpers.mjs';
import { editPicture } from './message-edit-picture.mjs';
import { fieldState, fieldValue } from '../field.mjs';

const text = loc => loc.textContent().catch(() => '');
/** The last message of `frame` that holds `words`, not a reply (its quote may hold them too). */
const msg = (frame, words) => frame.locator('.msg:not(.sys):not(.is-reply)', { hasText: words }).last();
const pencil = m => m.locator('.react-bar .react-edit');
const MARK = /^\(modifié à \d\d:\d\d/;

/** The bar of `m` shown (the pointer on its text): its pencil there or not. */
async function hasPencil(m) {
  await m.locator('.msg-body').hover();
  return (await pencil(m).count()) === 1 && (await pencil(m).isVisible());
}

/** Captures of the panel `P` at 360 px, light then dark; `prepare` readies the view. */
async function narrow(P, p, name, prepare) {
  const small = await smallPanel(P);
  await prepare(small);
  for (const s of ['light', 'dark']) {
    await scheme(small, s);
    await shot(small.page, `${name}-360-${s}`);
  }
  await closeSmall(small, p);
}

export async function messageEdit({ A, B, a, b }) {
  const field = a.frame.locator('[data-name="text"]');
  await say(a.frame, 'on jou ce soir ?');
  const atA = msg(a.frame, 'ce soir'),
    atB = msg(b.frame, 'ce soir');
  check(await until(async () => (await atB.count()) === 1), 'edit: Hugo gets Léa’s message');

  // ---- the pencil: mine only, right of « Répondre », with its label
  check(await until(() => hasPencil(atA)), 'edit: the pencil on my message, in its bar');
  const [reply, edit] = await Promise.all([atA.locator('.react-reply').boundingBox(), pencil(atA).boundingBox()]);
  check(
    edit.x > reply.x && Math.abs(edit.y - reply.y) < 2 && (await pencil(atA).getAttribute('aria-label')) === 'Modifier',
    'edit: « Modifier », right of « Répondre »',
  );
  await shot(a.page, '02r-edit-pencil');
  check(!(await hasPencil(msg(a.frame, 'avec plaisir'))), 'edit: no pencil on Hugo’s message, at Léa');
  check(!(await hasPencil(atB)), 'edit: no pencil on Léa’s message, at Hugo');
  await shot(b.page, '02r-edit-pencil-dark');

  // ---- edit mode: the bar, the field holding the text, the draft set aside
  await field.fill('mon brouillon');
  await atA.locator('.msg-body').hover();
  await pencil(atA).click();
  const bar = a.frame.locator('.edit-bar');
  check(
    (await until(async () => (await fieldValue(field)) === 'on jou ce soir ?')) &&
      (await text(bar.locator('.reply-quote'))) === 'on jou ce soir ?' &&
      (await text(bar)).includes('Modifier ton message'),
    'edit: the edit bar shows the message, the field holds its text',
  );
  check(
    (await a.frame.locator('[aria-label="Fichier, sticker, GIF, emoji"]').count()) === 1,
    'edit: the « + » stays while editing (emoji only: message-edit-picture.mjs)',
  );
  await shot(a.page, '02s-edit-bar');
  await field.fill('on joue ce soir ?');
  await field.press('Enter');
  check(
    await until(async () => (await fieldValue(field)) === 'mon brouillon' && (await bar.count()) === 0),
    'edit: sent, the bar gone, the draft back in the field',
  );

  // ---- B sees the new text and its mark, its full date in the tooltip
  check(
    await until(async () => (await text(atB.locator('.msg-body'))).includes('on joue ce soir ?'), 8000),
    'edit: Hugo sees the new text, in place',
  );
  const mark = atB.locator('.msg-edited');
  check(MARK.test(await text(mark)), `edit: « ${await text(mark)} » at the end of the message`);
  check(
    (await b.frame.locator('.msg:not(.is-reply)', { hasText: 'ce soir' }).count()) === 1,
    'edit: one message, no new one sent',
  );
  await mark.locator('time').hover();
  const tip = await tipSaying(b.frame, t => / à \d\d:\d\d$/.test(t) && /\d{4}/.test(t));
  check(!!tip?.inside, `edit: the mark’s full date in the library’s tooltip (« ${tip?.text} »)`);
  await shot(b.page, '02t-edit-marker-dark');
  await atA.locator('.msg-body').hover();
  await shot(a.page, '02t-edit-marker');

  // ---- B replies; A edits again, adding « @Hugo »: marked for him, the reply's quote follows
  await field.fill(''); // the draft dropped
  await atB.locator('.msg-body').hover();
  await atB.locator('.react-reply').click();
  await say(b.frame, 'carrément');
  const quoteAtB = b.frame.locator('.msg.is-reply', { hasText: 'carrément' }).last().locator('.reply-quote');
  check(await until(async () => (await text(quoteAtB)) === 'on joue ce soir ?'), 'edit: Hugo replies, quoting it');
  await atA.locator('.msg-body').hover();
  await pencil(atA).click();
  await until(async () => (await fieldValue(field)) === 'on joue ce soir ?');
  await field.fill('on joue ce soir @Hugo ?');
  await field.press('Enter');
  check(
    await until(async () => (await atB.getAttribute('class'))?.includes('is-mention'), 8000),
    'edit: « @Hugo » added by the edit, Hugo sees the message marked as mentioning him',
  );
  check(
    await until(async () => (await text(quoteAtB)) === 'on joue ce soir @Hugo ?', 8000),
    'edit: the reply’s quote shows the new text, at Hugo',
  );
  const quoteAtA = a.frame.locator('.msg.is-reply', { hasText: 'carrément' }).last().locator('.reply-quote');
  check(await until(async () => (await text(quoteAtA)) === 'on joue ce soir @Hugo ?', 8000), 'edit: and at Léa');
  await shot(a.page, '02u-edit-quote');
  await shot(b.page, '02u-edit-quote-dark');

  // ---- ↑ in the empty field: the edit of my last message still editable, the caret at its end (add-message-edit,
  // « La flèche du haut »)
  await field.fill('');
  await field.press('ArrowUp');
  check(
    await until(
      async () =>
        (await fieldValue(field)) === 'on joue ce soir @Hugo ?' &&
        (await text(bar.locator('.reply-quote'))).startsWith('on joue ce soir'),
    ),
    'edit: ↑ in the empty field opens the edit of my last message',
  );
  check(
    await fieldState(field).then(s => s.caret === s.value.length && s.focused),
    'edit: ↑ — the field focused, the caret at the end',
  );
  await shot(a.page, '02u-edit-arrow-up');
  await field.press('Escape');
  check(
    await until(async () => (await bar.count()) === 0 && (await fieldValue(field)) === ''),
    'edit: Échap after ↑, nothing changed',
  );

  // ---- the keyboard reaches the pencil: Shift+Tab from the field, back through the chat (a message's bar shows while
  // the focus is in it)
  // the pointer off the messages: the keyboard alone shows the bar (a bar shown by the pointer would hide a focus lost
  // on the way, as it once was)
  await field.hover();
  await field.focus();
  let reached = false;
  const trail = [];
  for (let i = 0; i < 40 && !reached; i++) {
    await a.page.keyboard.press('Shift+Tab');
    const at = await a.frame.evaluate(() => {
      const e = document.activeElement,
        m = e?.closest('.msg');
      return {
        reached: e?.getAttribute('aria-label') === 'Modifier' && !!m?.textContent.includes('ce soir'),
        what: `${e?.tagName}.${e?.className}[${e?.getAttribute('aria-label') ?? ''}]@${m?.dataset.msg ?? '-'}`,
        hasFocus: document.hasFocus(),
      };
    });
    reached = at.reached;
    trail.push(`${at.what}${at.hasFocus ? '' : '(no focus)'}`);
  }
  check(
    reached && (await pencil(atA).isVisible()),
    `edit: Shift+Tab from the field reaches « Modifier », its bar shown${reached ? '' : ` — ${trail.join(' → ')}`}`,
  );
  await shot(a.page, '02u-edit-keyboard');
  await field.focus();

  // ---- 360 px: the pencil, the edit bar with the field, the edited message and the quote
  await narrow(A, a, '02s-edit-bar', async small => {
    const m = msg(small.frame, 'ce soir');
    check(await until(() => hasPencil(m)), 'edit: 360 px, the pencil');
    for (const s of ['light', 'dark']) {
      await scheme(small, s);
      await shot(small.page, `02r-edit-pencil-360-${s}`);
    }
    await pencil(m).click();
    check(
      await until(async () => (await small.frame.locator('.edit-bar').count()) === 1),
      'edit: 360 px, the edit bar',
    );
  });
  await narrow(B, b, '02u-edit-quote', small =>
    until(async () => MARK.test(await text(msg(small.frame, 'ce soir').locator('.msg-edited')))),
  );

  // ---- a picture sent by mistake, taken off within the 5 minutes; the « + » adds emoji only while editing
  await editPicture({ A, B, a, b, narrow });

  // ---- 5 minutes later (A's clock moved ahead): the pencil is gone, live
  await a.frame.evaluate(skew => {
    const real = Date.now;
    window.__realNow = real;
    Date.now = () => real() + skew;
  }, 5 * 60_000);
  await field.hover();
  check(
    await until(async () => (await pencil(atA).count()) === 0, 8000),
    'edit: 5 minutes after sending, the pencil is gone without a reload',
  );
  await field.fill('');
  await field.press('ArrowUp');
  await a.page.waitForTimeout(300);
  check((await bar.count()) === 0, 'edit: 5 minutes later, ↑ in the empty field opens nothing');
  await atA.locator('.msg-body').hover();
  await shot(a.page, '02v-edit-too-late');
  await a.frame.evaluate(() => (Date.now = window.__realNow));
  await field.hover();
}
