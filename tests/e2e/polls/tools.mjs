// What the poll steps share: a poll written by the host and continued in the chat, its choices, a click on a gradient.
import { Poll } from '@slopesque/engines';
import { check, until } from '../lib.mjs';
import { say } from '../run/helpers.mjs';

export function pollTools({ h, g }) {
  /** The host writes a poll in the Sondage (`build` fills it; results secret or not), publishes it, then changes the
   *  activity: it goes on in the chat. One change of activity each way (another one would reset the poll being written). */
  async function pollToChat(question, kind, build, secret = false) {
    await say(h.frame, '/activity sondage');
    await h.frame.locator('[data-poll="question"]').waitFor();
    await h.frame.locator('.bar .avatar').click();
    await h.frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
    const box = h.frame.getByLabel('Résultats secrets');
    if ((await box.isChecked()) !== secret) await box.click();
    await until(async () => (await box.isChecked()) === secret);
    await h.frame.locator('.drawer-right [aria-label="Fermer"]').click();
    await h.frame.locator('[data-poll="question"]').fill(question);
    await h.frame
      .getByRole('group', { name: 'Type de réponse' })
      .getByRole('button', { name: Poll.POLL_KINDS[kind].name, exact: true })
      .click();
    await build?.();
    await h.frame.getByRole('button', { name: 'Publier le sondage' }).click();
    await until(async () => (await g.frame.locator('.stage-head .topic', { hasText: question }).count()) === 1, 8000);
    await say(h.frame, '/activity chat');
    const card = f => f.locator('.chat-stage .chat-poll', { hasText: question }); // the chat on the stage (it was in the drawer during the Sondage)
    check(
      await until(
        async () =>
          (await card(g.frame).locator('.chat-poll-left').count()) === 1 && (await card(h.frame).count()) === 1,
        8000,
      ),
      `${question} — continued in the chat, open, its time left shown`,
    );
    return { gc: card(g.frame), hc: card(h.frame) };
  }
  async function choices(labels) {
    for (let i = 2; i < labels.length; i++) await h.frame.locator('[data-action="poll-add"]').click();
    for (const [i, l] of labels.entries()) await h.frame.locator(`[data-poll="choice"][data-i="${i}"]`).fill(l);
  }
  /** Clicks a gradient at a point of its own coordinates (corners(): slider 0..1, polygon of radius 1). */
  async function clickGradient(card, n, p) {
    const svg = card.locator('[data-gradient]');
    const at = n === 2 ? [18 + 264 * p[0], 20] : [150 + 64 * p[0], 98 + 64 * p[1]];
    const position = await svg.evaluate((el, [x, y]) => {
      const q = new DOMPoint(x, y).matrixTransform(el.getScreenCTM()),
        r = el.getBoundingClientRect();
      return { x: q.x - r.left, y: q.y - r.top };
    }, at);
    await svg.click({ position });
  }
  const closed = card =>
    until(async () => (await card.locator('.chat-poll-count').textContent()).includes('Terminé'), 8000);
  const loaded = card =>
    card
      .locator('.poll-results img')
      .evaluateAll(xs => xs.length > 0 && xs.every(i => i.complete && i.naturalWidth > 0));
  return { pollToChat, choices, clickGradient, closed, loaded };
}
