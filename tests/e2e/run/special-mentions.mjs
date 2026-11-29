// « @everyone » and « @activity » (openspec: add-mentions, decision 7), after the mentions of a player (mentions.mjs).
// In the chat, « @ » offers « @everyone » (« tout le salon ») then « @activity » (« les membres présents »: B is here)
// first; A sends « @everyone »: B sees it marked as mentioning him, in the accent. A (the host) chooses the Trou du
// cul, B takes a seat, A watches: B, the only one seated, is not offered « @activity », and his « @activity » typed by
// hand mentions no one (A, a spectator, sees it unmarked, as text); A is offered it (« les joueurs à la table ») and
// his « @activity » marks B, seated. B leaves the table, A goes back to the chat. Captures at the usual width and at
// 360 px, light and dark.
import { check, shot, until } from '../lib.mjs';
import { closeSmall, say, scheme, smallPanel } from './helpers.mjs';

const text = loc => loc.textContent().catch(() => '');
const options = frame => frame.locator('.emoji-suggest li');
const optionTexts = frame => options(frame).allTextContents();
/** The last player's message of `frame` that holds `words`. */
const msg = (frame, words) => frame.locator('.msg:not(.sys):not(.is-reply)', { hasText: words }).last();
const marked = async loc => !!(await loc.getAttribute('class').catch(() => ''))?.includes('is-mention');

export async function specialMentions({ B, a, b }) {
  // ---- « @ » offers « @everyone » then « @activity » first, with their meaning, before the members
  const field = a.frame.locator('[name="text"]'),
    fieldB = b.frame.locator('[name="text"]');
  await field.fill('@');
  check(
    await until(async () => {
      const [first, second] = await optionTexts(a.frame);
      return first === '@everyonetout le salon' && second === '@activityles membres présents';
    }, 8000),
    'special mentions: « @ » offers « @everyone » (tout le salon) then « @activity » (les membres présents) first',
  );
  await shot(a.page, '02r-special-suggest');
  await fieldB.fill('@');
  await until(async () => (await text(options(b.frame).first())).startsWith('@everyone'));
  await shot(b.page, '02r-special-suggest-dark');
  await fieldB.fill('');

  // ---- A sends « @everyone »: B sees it marked, in the accent; A's own message is not marked
  await field.press('Tab');
  check(
    await until(async () => (await field.inputValue()) === '@everyone '),
    'special mentions: Tab writes « @everyone »',
  );
  await field.pressSequentially('ce soir ?');
  await field.press('Enter');
  const everyoneB = msg(b.frame, 'ce soir ?');
  check(
    (await until(() => marked(everyoneB), 8000)) &&
      (await text(everyoneB.locator('.msg-mention.is-special.is-me'))) === '@everyone',
    'special mentions: B sees « @everyone » marked as mentioning him, in the accent',
  );
  const everyoneA = msg(a.frame, 'ce soir ?');
  await until(async () => (await everyoneA.locator('.msg-mention.is-special').count()) === 1);
  check(
    !(await marked(everyoneA)) &&
      (await everyoneA.locator('.msg-mention.is-me, [style*="--mention-color"]').count()) === 0,
    'special mentions: A’s own « @everyone » is not marked, and has no player’s colour',
  );
  await shot(a.page, '02s-everyone');
  await shot(b.page, '02s-everyone-me-dark');

  // ---- a card table: A (the host) chooses the Trou du cul, B takes a seat, A watches
  await say(a.frame, '/activity');
  await a.frame.locator('.act-tile', { hasText: 'Cartes' }).click();
  await a.frame.locator('.act-format', { hasText: 'Trou du cul' }).click();
  await b.frame.getByRole('button', { name: 'Prendre une place' }).click({ timeout: 15000 });
  check(
    await until(async () => (await a.frame.locator('.cg-seat', { hasText: 'Hugo' }).count()) === 1, 8000),
    'special mentions: B seated at the Trou du cul, A watching',
  );
  // B, the only one seated, is not offered « @activity »; typed by hand, it mentions no one
  await fieldB.fill('@');
  await until(async () => (await text(options(b.frame).first())).startsWith('@everyone'));
  check(
    !(await optionTexts(b.frame)).some(o => o.startsWith('@activity')),
    'special mentions: no « @activity » offered to the only player seated',
  );
  await fieldB.fill('@activity hors jeu');
  await fieldB.press('Enter');
  const alone = msg(a.frame, 'hors jeu');
  check(
    (await until(async () => (await alone.count()) === 1, 8000)) &&
      !(await marked(alone)) &&
      (await alone.locator('.msg-mention').count()) === 0,
    'special mentions: B’s « @activity » with no one else seated: A (a spectator) sees it unmarked, as text',
  );
  // A is offered « @activity » (the players at the table); it marks B, seated
  await field.fill('@');
  check(
    await until(async () => (await optionTexts(a.frame)).includes('@activityles joueurs à la table'), 8000),
    'special mentions: during a card game, « @activity » offered as « les joueurs à la table »',
  );
  await shot(a.page, '02t-activity-suggest-table');
  await field.fill('@activity à toi de jouer');
  await field.press('Enter');
  const activityB = msg(b.frame, 'à toi de jouer');
  check(
    (await until(() => marked(activityB), 8000)) &&
      (await text(activityB.locator('.msg-mention.is-special.is-me'))) === '@activity',
    'special mentions: B, seated, sees A’s « @activity » marked as mentioning him',
  );
  check(!(await marked(msg(a.frame, 'à toi de jouer'))), 'special mentions: A’s own « @activity » not marked');
  await shot(a.page, '02t-activity');
  await shot(b.page, '02t-activity-me-dark');

  // ---- B leaves the table, A goes back to the chat; the two messages stay marked at B (frozen when sent)
  await b.frame.locator('[data-action="table-leave"]').click();
  check(
    await until(async () => (await a.frame.locator('.cg-seat', { hasText: 'Hugo' }).count()) === 0, 8000),
    'special mentions: B left the table',
  );
  await say(a.frame, '/activity chat');
  check(
    await until(async () => (await b.frame.locator('.chat-stage .chat').count()) === 1, 8000),
    'special mentions: back to the chat',
  );
  check(await until(() => marked(msg(b.frame, 'à toi de jouer'))), 'special mentions: « @activity » still marks B');

  // ---- 360 px, light and dark: the suggestions, then the two messages that mention B
  const small = await smallPanel(B);
  const smallField = small.frame.locator('[name="text"]');
  await smallField.fill('@');
  check(
    await until(async () => (await optionTexts(small.frame)).includes('@activityles membres présents'), 8000),
    'special mentions: 360 px, « @ » offers « @everyone » and « @activity »',
  );
  for (const s of ['light', 'dark']) {
    await scheme(small, s);
    await shot(small.page, `02r-special-suggest-360-${s}`);
  }
  await smallField.press('Escape');
  await smallField.fill('');
  await until(() => marked(msg(small.frame, 'à toi de jouer')));
  for (const s of ['light', 'dark']) {
    await scheme(small, s);
    await shot(small.page, `02t-special-messages-360-${s}`);
  }
  await closeSmall(small, b);
}
