// What the poll steps share: a poll written by Hugo in the Sondage app and sent into the chat, its choices, a click on a
// gradient.
import { Poll } from '@slopesque/engines';
import { check, until } from '../lib.mjs';

export function pollTools({ h, g }) {
  const rail = h.frame.locator('.app-rail'),
    pane = h.frame.locator('.app-pane[data-app="poll"]');
  /** The Sondage app shown: opened from the launcher the first time, its bubble afterwards. */
  async function openApp() {
    const bubble = rail.getByRole('button', { name: 'Sondage', exact: true });
    if ((await bubble.count()) === 1) await bubble.click();
    else {
      await rail.getByRole('button', { name: 'Applications', exact: true }).click();
      await h.frame
        .locator('.launcher')
        .getByRole('button', { name: /^Sondage/ })
        .click();
    }
    await pane.locator('[data-poll="question"]').waitFor();
  }
  /** Hugo writes a poll in the Sondage app (`build` fills it; results secret or not), sends it into the chat, then goes
   *  back to the room: its card in the chat of both players. */
  async function pollToChat(question, kind, build, secret = false) {
    await openApp();
    await pane.locator('[data-poll="question"]').fill(question);
    await pane
      .getByRole('group', { name: 'Type de réponse' })
      .getByRole('button', { name: Poll.POLL_KINDS[kind].name, exact: true })
      .click();
    await build?.();
    const box = pane.getByRole('checkbox', { name: 'Résultats secrets' });
    if ((await box.isChecked()) !== secret) await box.click();
    const card = f => f.locator('.chat-stage .chat-poll', { hasText: question });
    // Hugo posts more than 5 polls in the run (LIMITS.polls: 5 a minute): refused, the draft kept, sent again later
    for (let i = 0; i < 8; i++) {
      await pane.getByRole('button', { name: 'Envoyer dans le chat' }).click();
      if (await until(async () => (await card(g.frame).count()) === 1, 8000)) break;
      if ((await pane.getByText('Doucement : trop de sondages.').count()) === 0) break;
      await new Promise(r => setTimeout(r, 5000));
    }
    await rail.getByRole('button', { name: 'Salon', exact: true }).click();
    check(
      await until(
        async () =>
          (await card(g.frame).locator('.chat-poll-left').count()) === 1 && (await card(h.frame).count()) === 1,
        8000,
      ),
      `${question} — sent into the chat from the app, open, its time left shown`,
    );
    return { gc: card(g.frame), hc: card(h.frame) };
  }
  async function choices(labels) {
    for (let i = 2; i < labels.length; i++) await pane.locator('[data-action="poll-add"]').click();
    for (const [i, l] of labels.entries()) await pane.locator(`[data-poll="choice"][data-i="${i}"]`).fill(l);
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
