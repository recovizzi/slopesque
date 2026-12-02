// The Sondage's answer phase in a panel 360 px wide (openspec: refactor-architecture, ui-library « Aucun débordement
// horizontal à 360 px »): the host's « Valider ma réponse » and « Terminer le sondage » wrap, centred, nothing wider
// than the stage. A second panel of the host's, opened at 360 px at once (a panel keeps its narrowed width when the
// page grows back). Light and dark. Run last: the poll is ended, back to the Chat.
import { Poll } from '@slopesque/engines';
import { check, shot, until } from '../lib.mjs';
import { inside, overflows, say, scheme } from '../run/helpers.mjs';

export async function narrowPoll({ H, h, g }) {
  await say(h.frame, '/activity sondage');
  await h.frame.locator('[data-poll="question"]').waitFor();
  await h.frame.locator('[data-poll="question"]').fill('On part quand ?');
  await h.frame
    .getByRole('group', { name: 'Type de réponse' })
    .getByRole('button', { name: Poll.POLL_KINDS.choices.name, exact: true })
    .click();
  await h.frame.locator('[data-poll="choice"][data-i="0"]').fill('En juillet');
  await h.frame.locator('[data-poll="choice"][data-i="1"]').fill('En août');
  await h.frame.getByRole('button', { name: 'Publier le sondage' }).click();
  await until(async () => (await g.frame.locator('.poll-option').count()) === 2, 8000);

  const narrow = await H.open({ w: 360, h: 620 });
  const { frame } = narrow,
    answer = frame.getByRole('button', { name: 'Valider ma réponse' }),
    end = frame.getByRole('button', { name: 'Terminer le sondage' });
  check(
    await until(async () => (await frame.evaluate(() => innerWidth)) === 360, 15000),
    'narrow poll: a second panel of the host, 360 px',
  );
  check(
    await until(async () => (await answer.count()) === 1 && (await end.count()) === 1, 15000),
    'narrow poll: the answer phase, the host sees « Valider ma réponse » and « Terminer le sondage »',
  );
  const wide = await overflows(frame);
  check(wide.length === 0, `narrow poll: nothing wider than the stage (${wide.join(', ') || 'nothing'})`);
  const [a, e] = [await answer.boundingBox(), await end.boundingBox()];
  check(
    (await inside(answer)) && (await inside(end)) && e.y >= a.y + a.height,
    'narrow poll: the two buttons inside the panel, « Terminer le sondage » on its own line',
  );
  await end.scrollIntoViewIfNeeded();
  await shot(narrow.page, '45-poll-answer-360');
  check(await scheme(narrow, 'dark'), 'narrow poll: the dark theme');
  await shot(narrow.page, '45-poll-answer-360-dark');
  await end.click();
  check(
    await until(async () => (await g.frame.locator('.stage-grid .poll-bars').count()) === 1, 8000),
    'narrow poll: « Terminer le sondage » from the narrow panel ends it',
  );
  await narrow.page.close();
  await h.page.bringToFront();
  await say(h.frame, '/activity chat');
  await g.frame.locator('.chat-stage .chat').waitFor();
}
