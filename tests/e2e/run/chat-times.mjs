// The messages' times (openspec: add-message-times), seen by B after A's three quick messages of chatExtras: one
// separator « Aujourd'hui » (a new room: every line is today's), one time under A's group, under its last message;
// B's message just before them (the draft sent, from another player) ends its own group. A message 5 min later, and
// the older periods, can't be made here (the server dates each message): the unit and component tests cover them.
import { check } from '../lib.mjs';

const DRAFT = 'à tout à l’heure, brouillon'; // chat.mjs's draft, sent by B

export async function times(b) {
  const list = b.frame.locator('.chat-stage .chat');
  const row = text => list.locator(':scope > li', { hasText: text });
  const time = text => row(text).locator('time.msg-time');
  const periods = await list
    .locator(':scope > li.chat-period [role="separator"]')
    .evaluateAll(s => s.map(e => e.getAttribute('aria-label')));
  check(
    periods.length === 1 && periods[0] === "Aujourd'hui",
    `times: one separator « Aujourd'hui » in a room of today (${periods.join(', ')})`,
  );
  const [first, second, last] = await Promise.all(['ok 👍', 'va sur', 'photo.png'].map(t => time(t).count()));
  check(first === 0 && second === 0 && last === 1, 'times: three quick messages of A, one time under the last');
  const t = time('photo.png');
  const [shown, exact, tip] = [await t.textContent(), await t.getAttribute('datetime'), await t.getAttribute('title')];
  check(
    /^\d\d:\d\d$/.test(shown) &&
      Math.abs(Date.parse(exact) - Date.now()) < 5 * 60_000 &&
      / \d{4} à \d\d:\d\d$/.test(tip) &&
      tip.endsWith(shown),
    `times: « ${shown} », its instant (${exact}) and its full date on hover (« ${tip} »)`,
  );
  const afterDraft = await row(DRAFT).evaluate(li => li.nextElementSibling?.textContent ?? '');
  check(
    afterDraft.includes('ok 👍') && (await time(DRAFT).count()) === 1,
    "times: B's message just before A's ends its group (another player): its own time",
  );
}
