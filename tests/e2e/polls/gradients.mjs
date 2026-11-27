// The poll steps on a gradient: a slider between two ends, a triangle, an octagon.
import { check, shot, until } from '../lib.mjs';
import { pollTools } from './tools.mjs';

// ---- 3. gradient 1D: a slider between two ends
export async function gradient1d({ h, g }) {
  const { pollToChat, choices, clickGradient, closed } = pollTools({ h, g });
  const { gc, hc } = await pollToChat('Plutôt mer ou montagne ?', 'gradient', () => choices(['Mer', 'Montagne']));
  check((await gc.locator('svg.gradient.g1[data-gradient]').count()) === 1, 'gradient 1D: the slider, clickable');
  await clickGradient(gc, 2, [0.8, 0]);
  check((await gc.locator('.g-dot.is-pending').count()) === 1, 'gradient 1D: my point placed before validating');
  await gc.getByRole('button', { name: 'Valider ma réponse' }).click();
  check(await closed(hc), 'gradient 1D: closed when everyone answered');
  const temps = await hc.locator('.poll-temps li').allTextContents();
  check(
    temps.length === 2 && (await hc.locator('.poll-temps li.win').textContent()).includes('Montagne'),
    `gradient 1D: two temperatures, « Montagne » the hottest (${temps.map(t => t.replace(/\s+/g, ' ').trim()).join(' / ')})`,
  );
  check((await hc.locator('.poll-heat .g-dot[data-names="Léa"]').count()) === 1, "gradient 1D: Léa's point, named");
  await shot(h.page, '42-chat-poll-gradient-1d');
}

// ---- 4. gradient 2D, 3 corners: the host answers, then ends it before Léa
export async function gradient3({ h, g }) {
  const { pollToChat, choices, clickGradient, closed } = pollTools({ h, g });
  const { gc, hc } = await pollToChat('Ton genre de film ?', 'gradient', () => choices(['Action', 'Comédie', 'Drame']));
  check((await hc.locator('svg.gradient.g2 .g-corner').count()) === 3, 'gradient 2D: a triangle (3 corners)');
  await clickGradient(hc, 3, [0, -0.7]);
  await hc.getByRole('button', { name: 'Valider ma réponse' }).click();
  await until(async () => (await hc.locator('.chat-poll-done').count()) === 1);
  check(
    (await gc.getByRole('button', { name: 'Terminer le sondage' }).count()) === 0,
    'gradient 2D: only its host can end it',
  );
  await hc.getByRole('button', { name: 'Terminer le sondage' }).click();
  check(
    (await closed(gc)) && (await gc.locator('.chat-poll-count').textContent()).includes('1 réponse'),
    'gradient 2D: ended by its host, 1 answer',
  );
  check(
    (await gc.getByRole('button', { name: 'Valider ma réponse' }).count()) === 0,
    'gradient 2D: closed, nothing to answer any more',
  );
  check(
    (await gc.locator('.poll-temps li').count()) === 3 &&
      (await gc.locator('.poll-temps li.win').textContent()).includes('Action'),
    'gradient 2D: 3 temperatures, « Action » the hottest',
  );
  check(
    await gc.locator('.poll-heat svg').evaluate(svg => {
      const img = svg.querySelector('image'),
        id = img?.getAttribute('clip-path')?.match(/#([^)]+)/)?.[1];
      const clip = id && document.getElementById(id);
      return (
        (!!clip && svg.contains(clip)) ||
        clip?.querySelector('polygon')?.getAttribute('points') ===
          svg.querySelector('.g-outline')?.getAttribute('points')
      );
    }),
    "gradient 2D: the heatmap clipped by its own triangle (another poll's slider above it)",
  );
  check(
    await until(
      async () =>
        (await h.frame.locator('.msg', { hasText: 'Ton genre de film ? » terminé : 1 réponse' }).count()) === 1,
    ),
    'gradient 2D: the chat says it ended',
  );
  await shot(g.page, '43-chat-poll-gradient-2d');
}

// ---- 5. gradient 2D, 8 corners (the most)
export async function gradient8({ h, g }) {
  const { pollToChat, choices, clickGradient, closed } = pollTools({ h, g });
  const labels = ['Nord', 'Nord-est', 'Est', 'Sud-est', 'Sud', 'Sud-ouest', 'Ouest', 'Nord-ouest'];
  const { gc, hc } = await pollToChat('Où partir ?', 'gradient', () => choices(labels));
  check((await gc.locator('svg.gradient.g2 .g-corner').count()) === 8, 'gradient 2D: an octagon (8 corners)');
  await clickGradient(gc, 8, [0.62, 0]); // towards « Est »
  await gc.getByRole('button', { name: 'Valider ma réponse' }).click();
  check(await closed(hc), 'gradient 8 corners: closed when everyone answered');
  check(
    (await hc.locator('.poll-temps li').count()) === 8 &&
      (await hc.locator('.poll-temps li.win').textContent()).includes('Est'),
    'gradient 8 corners: 8 temperatures, « Est » the hottest',
  );
  await shot(h.page, '44-chat-poll-gradient-8');
}
