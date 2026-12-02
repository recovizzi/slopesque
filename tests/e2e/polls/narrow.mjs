// A poll of the chat answered in a panel 360 px wide (openspec: refactor-architecture, ui-library « Aucun débordement
// horizontal à 360 px »): its author's « Valider ma réponse » and « Terminer le sondage » wrap, nothing wider than the
// stage. A second panel of Hugo's, opened at 360 px at once (a panel keeps its narrowed width when the page grows
// back). Light and dark. Run last: the poll is ended from the narrow panel.
import { check, shot, until } from '../lib.mjs';
import { inside, overflows, scheme } from '../run/helpers.mjs';
import { pollTools } from './tools.mjs';

export async function narrowPoll({ H, h, g }) {
  const { pollToChat, choices, closed } = pollTools({ h, g });
  const { gc } = await pollToChat('On part quand ?', 'choices', () => choices(['En juillet', 'En août']));

  const narrow = await H.open({ w: 360, h: 620 });
  const { frame } = narrow,
    card = frame.locator('.chat-stage .chat-poll', { hasText: 'On part quand ?' }),
    answer = card.getByRole('button', { name: 'Valider ma réponse' }),
    end = card.getByRole('button', { name: 'Terminer le sondage' });
  check(
    await until(async () => (await frame.evaluate(() => innerWidth)) === 360, 15000),
    'narrow poll: a second panel of Hugo, 360 px',
  );
  check(
    await until(async () => (await answer.count()) === 1 && (await end.count()) === 1, 15000),
    'narrow poll: its author sees « Valider ma réponse » and « Terminer le sondage » in the chat',
  );
  await end.scrollIntoViewIfNeeded();
  const wide = await overflows(frame);
  check(wide.length === 0, `narrow poll: nothing wider than the stage (${wide.join(', ') || 'nothing'})`);
  check((await inside(answer)) && (await inside(end)), 'narrow poll: the two buttons inside the panel');
  await shot(narrow.page, '45-poll-answer-360');
  check(await scheme(narrow, 'dark'), 'narrow poll: the dark theme');
  await shot(narrow.page, '45-poll-answer-360-dark');
  await end.click();
  check(await closed(gc), 'narrow poll: « Terminer le sondage » from the narrow panel ends it');
  await narrow.page.close();
  await h.page.bringToFront();
}
