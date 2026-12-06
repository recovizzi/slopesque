// « Par couronnes »: what I rated by average, then « Pas encore notées par toi… » with the others by date; the order never
// betrays a hidden average. A second proposition of Léa, rated by her only (Hugo did not).
import { check, shot, until } from '../lib.mjs';
import { P1 } from './write.mjs';
import { order, pane, publish, rate, write } from './setup.mjs';

export const P2 = 'Revoir la dernière donne du Tarot';

export async function ordering({ h, g }) {
  await write(g.frame, P2, 'À la fin d’une donne, un bouton « Revoir » qui rejoue les plis un par un.');
  await publish(g.frame);
  await rate(g.frame, P2, '3');
  check(
    await until(async () => (await order(h.frame)).join('|') === `${P2}|${P1}`),
    'proposals: « Par date »: the newest first (live at Hugo’s)',
  );
  check(
    await until(async () => (await pane(h.frame).locator('.proposal-count').textContent()).includes('2')),
    'proposals: the count says 2',
  );
  await pane(h.frame).getByRole('button', { name: 'Par couronnes' }).click();
  check(
    (await pane(h.frame).getByRole('button', { name: 'Par couronnes' }).getAttribute('aria-pressed')) === 'true',
    'proposals: « Par couronnes » is chosen',
  );
  check(
    await until(async () => (await order(h.frame)).join('|') === `${P1}|—|${P2}`),
    `proposals: Hugo: what he rated, the intertitle, then the others (${(await order(h.frame)).join('|')})`,
  );
  check(
    (await pane(h.frame).locator('.proposal-section').textContent()).includes('Pas encore notées par toi'),
    'proposals: the intertitle « Pas encore notées par toi — … »',
  );
  await shot(h.page, 'proposals-by-crowns');
  await pane(g.frame).getByRole('button', { name: 'Par couronnes' }).click();
  check(
    await until(async () => (await order(g.frame)).join('|') === `${P1}|${P2}`),
    `proposals: Léa rated both: by average (8 then 3), no intertitle (${(await order(g.frame)).join('|')})`,
  );
  await pane(h.frame).getByRole('button', { name: 'Par date' }).click();
  await pane(g.frame).getByRole('button', { name: 'Par date' }).click();
  check(await until(async () => (await order(h.frame)).join('|') === `${P2}|${P1}`), 'proposals: « Par date » again');
}
