// Jalons 5 and 6: the Demi-disque, the Sondage and the Roulette (B is the host since A gave it the role, in commands).
import { check, shot, until } from '../lib.mjs';
import { say } from './helpers.mjs';

export async function games({ a, b }) {
  // ---- jalon 5: the Demi-disque (B is the host since A gave it the role, in commands)
  const clickBoard = async (page, frame, fx, fy) => {
    const box = await frame.locator('.board:not([hidden])').boundingBox();
    await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
  };
  await say(b.frame, '/activity');
  await b.frame.locator('.act-tile', { hasText: 'Demi-disque' }).click();
  await b.frame.locator('.act-format', { hasText: 'Rayon libre' }).click();
  check(
    await until(async () => (await a.frame.locator('.board:not([hidden])').count()) === 1, 8000),
    'the host chose the Demi-disque: the disk for everyone',
  );
  await a.frame.getByRole('button', { name: 'Participer' }).click();
  check(
    await until(async () => (await b.frame.locator('.msg.sys', { hasText: 'rejoint la partie' }).count()) >= 1),
    'A joins the game (« Participer »)',
  );
  await b.frame.locator('[name="word"]').fill('La France');
  await clickBoard(b.page, b.frame, 0.3, 0.5);
  await b.frame.getByRole('button', { name: 'Lancer le tour' }).click();
  check(
    await until(
      async () =>
        (
          await a.frame
            .locator('.word')
            .textContent()
            .catch(() => '')
        ).includes('La France'),
      8000,
    ),
    'round: A sees the word',
  );
  check(
    (await a.frame.locator('.disk-rays [data-kind="target"], .ray-target').count()) === 0,
    "round: the host's ray hidden from A",
  );
  check((await a.frame.locator('.timer').count()) === 1, 'round: the answer time runs');
  await shot(a.page, '09-disk-guess');
  await clickBoard(a.page, a.frame, 0.32, 0.5);
  await a.frame.getByRole('button', { name: 'Valider mon rayon' }).click();
  check(
    await until(async () => (await a.frame.locator('.results .result').count()) >= 2, 8000),
    'every candidate validated: the results at once',
  );
  check(
    await until(async () => (await b.frame.locator('.results .perfect, .results .result .pts').count()) >= 1),
    'the host sees the results',
  );
  await shot(a.page, '10-disk-reveal');
  await a.frame.locator('.drawer-left .tab', { hasText: 'Classement' }).click();
  check(
    await until(async () => Number(await a.frame.locator('.rank-row.is-me .rank-score').textContent()) > 0),
    "A's score counts in the ranking",
  );
  await a.frame.locator('.drawer-left .tab', { hasText: 'Palmarès' }).click();
  check(
    await until(async () => (await a.frame.locator('.drawer-left').textContent()).includes('Léa')),
    "the Palmarès shows the round's results",
  );
  await shot(a.page, '10b-palmares');
  await a.frame.locator('.drawer-left .tab', { hasText: 'Chat' }).click();
  await b.frame.getByRole('button', { name: 'Tour suivant' }).click();
  check(
    await until(async () => (await b.frame.locator('[name="word"]').count()) === 1),
    'next round: the host writes a new word',
  );
  // ---- jalon 6: the Sondage and the Roulette (B hosts)
  await say(b.frame, '/activity sondage'); // written out: no window
  await b.frame.locator('[data-poll="question"]').waitFor();
  await b.frame.locator('[data-poll="question"]').fill('Où partir cet été ?');
  await b.frame.locator('[data-poll="choice"][data-i="0"]').fill('Japon');
  await b.frame.locator('[data-poll="choice"][data-i="1"]').fill('Islande');
  check(
    await b.frame.locator('[data-poll="choice"][data-i="1"]').evaluate(e => e === document.activeElement),
    'poll: typing keeps the focus in the field',
  );
  await b.frame.getByRole('button', { name: 'Publier le sondage' }).click();
  check(
    await until(async () => (await a.frame.locator('.poll-option').count()) === 2, 8000),
    'poll: published, A sees the choices',
  );
  await a.frame.locator('.poll-option', { hasText: 'Islande' }).click();
  await a.frame.getByRole('button', { name: 'Valider ma réponse' }).click();
  check(
    await until(
      async () =>
        (
          await b.frame
            .locator('.poll-bars .bar-row.win')
            .textContent()
            .catch(() => '')
        ).includes('Islande'),
      8000,
    ),
    'poll: every candidate answered, the results (Islande first)',
  );
  await shot(b.page, '11-poll-results');
  await say(b.frame, '/activity');
  await b.frame.locator('.act-tile', { hasText: 'Roulette' }).click();
  await b.frame.locator('[data-wh="label"][data-i="0"]').waitFor();
  await b.frame.locator('[data-wh="label"][data-i="0"]').fill('Pizza');
  await b.frame.locator('[data-wh="label"][data-i="1"]').fill('Sushi');
  check(
    await until(
      async () =>
        (
          await a.frame
            .locator('.wheel-legend')
            .textContent()
            .catch(() => '')
        ).includes('Sushi'),
      8000,
    ),
    'wheel: A watches it being built',
  );
  await b.frame.getByRole('button', { name: 'Lancer la roue' }).click();
  check(
    await until(async () => (await a.frame.getByText('La roue tourne…').count()) >= 1, 5000),
    'wheel: spinning for everyone',
  );
  check(
    await until(
      async () =>
        /Pizza|Sushi/.test(
          await a.frame
            .locator('[data-winner]')
            .textContent()
            .catch(() => ''),
        ),
      12000,
    ),
    'wheel: the same winner shown after the spin',
  );
  check(
    await until(
      async () =>
        (await a.frame.locator('[data-winner]').textContent()) ===
        (await b.frame.locator('[data-winner]').textContent({ timeout: 1000 })),
      12000,
    ),
    'wheel: A and B see the same result',
  );
  await shot(a.page, '12-wheel-result');
}
