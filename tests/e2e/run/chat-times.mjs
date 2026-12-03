// The messages' times (openspec: add-message-times), seen by B after A's three quick messages of chatExtras: one
// separator « Aujourd'hui » (a new room: every line is today's), one time under A's group, under its last message;
// B's message just before them (the draft sent, from another player) ends its own group. A message 5 min later, and
// the older periods, can't be made here (the server dates each message): the unit and component tests cover them.
// The full date is the library's tooltip (hovered, or focused with Tab; inside the panel at 360 px too), and the
// screen reader's description of the time.
import { check, shot, until } from '../lib.mjs';
import { closeSmall, smallPanel, tipOf, tipSaying } from './helpers.mjs';

const DRAFT = 'à tout à l’heure, brouillon'; // chat.mjs's draft, sent by B

const timeOf = (p, text) =>
  p.frame.locator('.chat-stage .chat').locator(':scope > li', { hasText: text }).locator('time.msg-time');

export async function times({ A, B, a, b }) {
  const list = b.frame.locator('.chat-stage .chat');
  const row = text => list.locator(':scope > li', { hasText: text });
  const time = text => timeOf(b, text);
  const periods = await list
    .locator(':scope > li.chat-period [role="separator"]')
    .evaluateAll(s => s.map(e => e.getAttribute('aria-label')));
  check(
    periods.length === 1 && periods[0] === "Aujourd'hui",
    `times: one separator « Aujourd'hui » in a room of today (${periods.join(', ')})`,
  );
  const [first, second, last] = await Promise.all(['ok 👍', 'va sur', 'photo.png'].map(t => time(t).count()));
  check(first === 0 && second === 0 && last === 1, 'times: three quick messages of A, one time under the last');
  await timeTip(B, b, 'dark');
  await timeTip(A, a, 'light');
  const afterDraft = await row(DRAFT).evaluate(li => li.nextElementSibling?.textContent ?? '');
  check(
    afterDraft.includes('ok 👍') && (await time(DRAFT).count()) === 1,
    "times: B's message just before A's ends its group (another player): its own time",
  );
}

/** The time under A's last message, its full date in the library's tooltip: hovered, focused, Échap; in a second
 *  panel of the player `P`, 360 px wide. */
async function timeTip(P, p, scheme) {
  const t = timeOf(p, 'photo.png');
  const [shown, exact, described] = [
    await t.textContent(),
    await t.getAttribute('datetime'),
    await t.evaluate(e => document.getElementById(e.getAttribute('aria-describedby'))?.textContent),
  ];
  const full = text => / \d{4} à \d\d:\d\d$/.test(text) && text.endsWith(shown);
  await t.hover();
  const tip = await tipSaying(p.frame, full);
  check(
    /^\d\d:\d\d$/.test(shown) &&
      Math.abs(Date.parse(exact) - Date.now()) < 5 * 60_000 &&
      !!tip?.inside &&
      described === tip.text &&
      (await t.getAttribute('title')) === null,
    `times (${scheme}): « ${shown} », its instant (${exact}), its full date in the library's tooltip on hover ` +
      `(« ${tip?.text} »), inside the panel, the same for the screen reader`,
  );
  await shot(p.page, `02a-time-tip-${scheme}`);
  await p.frame.locator('[data-name="text"]').hover();
  await t.focus();
  check(!!(await tipSaying(p.frame, full)), `times (${scheme}): the time focused with the keyboard shows its tooltip`);
  await p.page.keyboard.press('Escape');
  check(
    await until(async () => (await tipOf(p.frame)) === null),
    `times (${scheme}): Échap hides the tooltip, the panel stays open`,
  );
  await t.evaluate(e => e.blur());
  check((await tipOf(p.frame)) === null, `times (${scheme}): no tooltip once the time is left`);
  // the narrowest panel (360 px): the tooltip stays inside it
  const small = await smallPanel(P);
  await timeOf(small, 'photo.png').hover();
  const inSmall = await tipSaying(small.frame, full);
  check(!!inSmall?.inside, `times (${scheme}), 360 px: the tooltip inside the panel (« ${inSmall?.text} »)`);
  await shot(small.page, `02a-time-tip-360-${scheme}`);
  await closeSmall(small, p);
}
