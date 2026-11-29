// Mentions (openspec: add-mentions): A (Léa) types « @ », the room's members are suggested, Tab takes Hugo, the message
// leaves; B (Hugo) sees it marked as mentioning him, A sees « @Hugo » in Hugo's colour, unmarked; B answers with
// « @Léa » taken by Entrée, then replies to A's message (the reply bar shows « @Hugo » without colour). B renames
// himself « Hugues »: A's old message shows « @Hugues » in his colour, and at both A and B the reply's quote shows
// « @Hugues » without colour (as does the bubble over it). No account id nor code in any message's text. Captures at
// the usual width and at 360 px, light and dark; Hugo gets his pseudo back after.
import { check, shot, until } from '../lib.mjs';
import { closeSmall, scheme, smallPanel } from './helpers.mjs';

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const text = loc => loc.textContent().catch(() => '');

/** The player `p` takes the pseudo `name` (Profil, in the right drawer). */
async function rename(p, name) {
  await p.frame.locator('.bar .avatar').click();
  await p.frame.locator('.drawer-right [name="pseudo"]').fill(name);
  await p.frame.locator('.drawer-right [name="pseudo"]').press('Enter');
  await p.frame.locator('.drawer-right [aria-label="Fermer"]').click();
}

/** The last message of `frame` that holds `words` (not a reply: its quote may hold them too). */
const msg = (frame, words) => frame.locator('.msg:not(.sys):not(.is-reply)', { hasText: words }).last();
/** The reply `words` in `frame`, and its quote. */
const replyIn = (frame, words) => frame.locator('.msg.is-reply', { hasText: words }).last();
const quoteOf = reply => reply.locator('.reply-ref .reply-quote');
/** A quote's mention shown with no member colour: no mention mark nor colour set inside it. */
const uncoloured = async loc => (await loc.locator('.msg-mention, [style*="--mention-color"]').count()) === 0;

/** Captures of the panel `P` at 360 px, light then dark (its usual scheme back after); `prepare` readies the view. */
async function narrow(P, p, name, prepare = async () => {}) {
  const small = await smallPanel(P);
  await prepare(small);
  for (const s of ['light', 'dark']) {
    await scheme(small, s);
    await shot(small.page, `${name}-360-${s}`);
  }
  await closeSmall(small, p);
}

export async function mentions({ A, B, a, b }) {
  // ---- « @ » suggests the members but me; Tab writes the one chosen
  const field = a.frame.locator('[name="text"]');
  await field.fill('Coucou @');
  const options = frame => frame.locator('.emoji-suggest li');
  check(
    await until(async () => (await options(a.frame).allTextContents()).some(o => o.includes('@Hugo'))),
    'mentions: « @ » suggests the room’s members (Hugo), after « @everyone » and « @activity »',
  );
  check(!(await text(a.frame.locator('.emoji-suggest'))).includes('@Léa'), 'mentions: I am not suggested to myself');
  await shot(a.page, '02m-mention-suggest');
  await b.frame.locator('[name="text"]').fill('@l');
  check(
    await until(async () => (await text(options(b.frame).first())).includes('@Léa')),
    'mentions: « @l » suggests Léa to Hugo (accents aside)',
  );
  await shot(b.page, '02m-mention-suggest-dark');
  await b.frame.locator('[name="text"]').fill('');
  await field.pressSequentially('H'); // « @everyone » first: « @H » leaves Hugo first
  await until(async () => (await text(options(a.frame).first())).includes('@Hugo'));
  await field.press('Tab');
  check(await until(async () => (await field.inputValue()) === 'Coucou @Hugo '), 'mentions: Tab writes « @Hugo »');
  await field.pressSequentially('on joue ?');
  await field.press('Enter');

  // ---- B sees it marked as mentioning him; A sees Hugo's colour, unmarked
  const atB = msg(b.frame, 'on joue ?');
  check(
    await until(async () => (await atB.getAttribute('class'))?.includes('is-mention')),
    'mentions: Hugo sees the message marked as mentioning him',
  );
  check((await text(atB.locator('.msg-mention.is-me'))) === '@Hugo', 'mentions: Hugo sees « @Hugo », marked as him');
  const atA = msg(a.frame, 'on joue ?');
  await until(async () => (await atA.locator('.msg-mention').count()) === 1);
  check(
    !(await atA.getAttribute('class')).includes('is-mention') && (await text(atA.locator('.msg-mention'))) === '@Hugo',
    'mentions: Léa sees « @Hugo », her own message not marked',
  );
  const color = await atA.locator('.msg-mention').evaluate(e => getComputedStyle(e).color);
  const hugo = await a.frame
    .locator('.msg:not(.sys) .msg-body > b', { hasText: 'Hugo' })
    .first()
    .evaluate(e => getComputedStyle(e).color)
    .catch(() => null);
  check(!hugo || color === hugo, `mentions: « @Hugo » in Hugo's colour (${color})`);
  await shot(a.page, '02n-mention');
  await shot(b.page, '02o-mention-me-dark');

  // ---- B answers « @Léa », taken by Entrée: Léa sees a mention of her
  const fieldB = b.frame.locator('[name="text"]');
  await fieldB.fill('Oui @lé');
  await until(async () => (await text(options(b.frame).first())).includes('@Léa'));
  await fieldB.press('Enter');
  check(await until(async () => (await fieldB.inputValue()) === 'Oui @Léa '), 'mentions: Entrée writes « @Léa »');
  await fieldB.pressSequentially('avec plaisir');
  await fieldB.press('Enter');
  check(
    await until(async () => (await msg(a.frame, 'avec plaisir').getAttribute('class'))?.includes('is-mention')),
    'mentions: Léa sees Hugo’s answer marked as mentioning her',
  );
  await shot(a.page, '02o-mention-me');
  await shot(b.page, '02n-mention-dark');
  await narrow(B, b, '02o-mention-me', async small => {
    await small.frame.locator('[name="text"]').fill('@');
    check(
      await until(async () => (await options(small.frame).allTextContents()).some(o => o.includes('@Léa'))),
      'mentions: 360 px, « @ » suggests Léa',
    );
    for (const s of ['light', 'dark']) {
      await scheme(small, s);
      await shot(small.page, `02m-mention-suggest-360-${s}`);
    }
    await small.frame.locator('[name="text"]').press('Escape');
    await small.frame.locator('[name="text"]').fill('');
  });

  // ---- B replies to A's message that mentions him: the reply bar quotes « @Hugo », without colour
  await atB.locator('.msg-body').hover();
  await atB.locator('.react-reply').click();
  const bar = b.frame.locator('.reply-bar .reply-quote');
  check(
    (await until(async () => (await text(bar)) === 'Coucou @Hugo on joue ?')) && (await uncoloured(bar)),
    'mentions: the reply bar quotes « @Hugo », without colour',
  );
  await fieldB.fill('je réponds');
  await fieldB.press('Enter');
  check(
    await until(async () => (await text(quoteOf(replyIn(a.frame, 'je réponds')))) === 'Coucou @Hugo on joue ?'),
    'mentions: Léa sees Hugo’s reply quoting « @Hugo »',
  );

  // ---- no account id nor code in any message's text
  const all = (await a.frame.locator('.msg').allTextContents()).join('\n');
  check(
    !UUID.test(all) && !all.includes(a.code) && !all.includes(b.code),
    'mentions: no account id nor code in the messages’ text',
  );

  // ---- B renames himself: A's old message shows his new pseudo, in his colour
  await rename(b, 'Hugues');
  check(
    await until(async () => (await text(atA.locator('.msg-mention'))) === '@Hugues', 8000),
    'mentions: Hugo renamed « Hugues », Léa’s old message shows « @Hugues »',
  );
  check(
    (await atA.locator('.msg-mention').evaluate(e => getComputedStyle(e).color)) === color,
    'mentions: still in his colour after the rename',
  );
  check(
    await until(async () => (await text(atB.locator('.msg-mention.is-me'))) === '@Hugues'),
    'mentions: Hugues sees his new pseudo in the old message',
  );
  // ---- the reply's quote follows the rename too, at both: « @Hugues », without colour (the message keeps his)
  for (const [p, who] of [
    [a, 'Léa'],
    [b, 'Hugues'],
  ]) {
    const quote = quoteOf(replyIn(p.frame, 'je réponds'));
    check(
      (await until(async () => (await text(quote)) === 'Coucou @Hugues on joue ?', 8000)) && (await uncoloured(quote)),
      `mentions: ${who} sees « @Hugues » in the reply’s quote, without colour`,
    );
    check(
      (await quote.evaluate(e => getComputedStyle(e).color)) !== color,
      `mentions: ${who}: the quote is not in Hugo’s colour`,
    );
  }
  await replyIn(a.frame, 'je réponds').locator('.reply-ref').hover();
  const pop = a.frame.locator('.quote-pop:not([hidden]) .msg-body');
  check(
    (await until(async () => (await text(pop)).includes('Coucou @Hugues on joue ?'))) && (await uncoloured(pop)),
    'mentions: the bubble over the quote shows « @Hugues », without colour',
  );
  await a.frame.locator('[name="text"]').hover();
  await shot(a.page, '02q-mention-quote-renamed');
  await shot(b.page, '02q-mention-quote-renamed-dark');
  await shot(a.page, '02p-mention-renamed');
  await shot(b.page, '02p-mention-renamed-dark');
  await narrow(A, a, '02p-mention-renamed', small =>
    until(async () => (await text(msg(small.frame, 'on joue ?').locator('.msg-mention'))) === '@Hugues', 8000),
  );
  await rename(b, 'Hugo');
  check(
    await until(async () => (await text(atA.locator('.msg-mention'))) === '@Hugo', 8000),
    'mentions: Hugo back to his pseudo',
  );
}
