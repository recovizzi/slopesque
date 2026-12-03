// The room's custom emoji in the chat's field, and the big emoji (openspec: add-stickers-app, « Emoji personnalisés
// dans le champ du chat », « Grands emoji »). A (Léa), `:ouf:` just added: typed letter by letter, the whole `:ouf:`
// becomes its picture in the field; Retour arrière erases it whole; typed again, the message leaves as the text and
// B sees the picture. Then one, two, three emoji alone (larger, a standard one as high as a custom one) and four (as
// usual). Light and dark at 780 px; at 360 px, a second panel of B: the field with a picture, the big emoji.
import { check, shot, until } from '../lib.mjs';
import { fieldValue } from '../field.mjs';
import { closeSmall, say, scheme, smallPanel, toBottom } from './helpers.mjs';

/** The shot in light then dark. */
async function both(p, name) {
  await shot(p.page, name);
  await scheme(p, 'dark');
  await shot(p.page, `${name}-dark`);
  await scheme(p, 'light');
}
const picIn = field => field.locator('img.rich-input-pic[data-text=":ouf:"]');
/** The heights of a big message's standard emoji (its text, the line's font) and custom ones (their pictures). */
const sizes = msg =>
  msg.locator('.msg-big').evaluate(big => {
    const pic = big.querySelector('img.emoji-custom')?.getBoundingClientRect().height ?? 0;
    return { font: parseFloat(getComputedStyle(big).fontSize), pic };
  });

export async function emojiField({ B, a, b }) {
  const f = a.frame,
    field = f.locator('[data-name="text"]');
  await field.fill('');
  await field.pressSequentially('trop :ou');
  check(
    (await picIn(field).count()) === 0 && (await fieldValue(field)) === 'trop :ou',
    'emoji field: `:ou` typed stays text',
  );
  await field.pressSequentially('f:');
  check(
    (await until(async () => (await picIn(field).count()) === 1)) &&
      (await fieldValue(field)) === 'trop :ouf:' &&
      !(await field.textContent()).includes(':ouf:'),
    'emoji field: the whole `:ouf:` typed becomes its picture in the field, the value stays its text',
  );
  await both(a, '46c0-field-emoji');
  await field.press('Backspace');
  check(
    (await until(async () => (await picIn(field).count()) === 0)) && (await fieldValue(field)) === 'trop ',
    'emoji field: Retour arrière erases the picture whole, never letter by letter',
  );
  await field.pressSequentially(':ouf: !');
  await field.press('Enter');
  const sent = b.frame.locator('.msg', { hasText: 'trop' }).last();
  check(
    (await until(async () => (await sent.locator('img.emoji-custom[alt=":ouf:"]').count()) === 1, 8000)) &&
      (await sent.textContent()).includes('trop'),
    'emoji field: the message leaves as the text `trop :ouf: !`, B sees the picture',
  );

  // ---- one, two, three emoji alone: larger, standard and custom as high; four: as usual
  const lines = b.frame.locator('.msg:not(.sys)');
  for (const text of [':ouf:', '😂😂', '😂 :ouf: 👍', '😂😂😂😂']) {
    const n = await lines.count();
    await say(f, text);
    await until(async () => (await lines.count()) > n, 8000);
  }
  const last = async back => lines.nth((await lines.count()) - back);
  check(
    await until(async () => (await (await last(1)).textContent()).includes('😂😂😂😂'), 8000),
    'big emoji: the four messages arrived',
  );
  const three = await sizes(await last(2));
  check(
    (await (await last(4)).locator('.msg-big').count()) === 1 &&
      (await (await last(3)).locator('.msg-big').count()) === 1 &&
      (await (await last(2)).locator('.msg-big').count()) === 1 &&
      (await (await last(1)).locator('.msg-big').count()) === 0,
    'big emoji: one, two and three emoji alone larger, four as usual',
  );
  check(
    three.font >= 38 && Math.abs(three.pic - three.font * 1.2) < 1.5 && three.pic >= 45 && three.pic <= 54,
    `big emoji: about 48 px, a custom one as high as a standard one (${JSON.stringify(three)})`,
  );
  await both(b, '46c-big-emoji');

  // ---- 360 px: B's second panel, a picture in his field, the big emoji
  const small = await smallPanel(B),
    s = small.frame,
    smallField = s.locator('[data-name="text"]');
  await smallField.pressSequentially('pour toi :ouf:');
  check(
    (await until(async () => (await picIn(smallField).count()) === 1)) &&
      (await fieldValue(smallField)) === 'pour toi :ouf:',
    'emoji field, 360 px: the picture in the field',
  );
  await toBottom(s.locator('.msg').last());
  await both(small, '46c1-field-emoji-360');
  await smallField.fill('');
  await closeSmall(small, b);
}
