// The games' details (openspec: roulette-activity, amphitheatre-mode, round-flow): the wheel's weights and its « Modifier
// la roue », a round of the Demi-disque in the Amphithéâtre, the scores reset by the host. Run after games() (B hosts,
// the wheel Pizza / Sushi drawn).
import { check, shot, until } from '../lib.mjs';
import { say } from '../page.mjs';

const text = loc => loc.textContent().catch(() => '');

export async function gamesExtras({ a, b }) {
  // ---- the wheel's weights: a weight is a share; over 100, said and the wheel can't be launched
  await b.frame.getByRole('button', { name: 'Modifier la roue' }).click();
  const weight = i => b.frame.locator(`[data-wh="weight"][data-i="${i}"]`);
  await weight(0).waitFor();
  await b.frame.getByRole('button', { name: '+ Ajouter une proposition' }).click();
  await b.frame.locator('[data-wh="label"][data-i="2"]').fill('Tacos');
  await weight(0).fill('60');
  const shares = () =>
    a.frame.locator('.wheel-legend b').evaluateAll(xs => xs.map(x => x.textContent.replace(/\s/g, ' ')).join(' / '));
  check(
    await until(async () => (await shares()) === '60 % / 20 % / 20 %', 8000),
    `wheel: 60 to Pizza, the two others share what is left — A sees 60 / 20 / 20 (${await shares()})`,
  );
  await weight(1).fill('50');
  check(
    await until(
      async () =>
        (await b.frame.getByRole('button', { name: 'Lancer la roue' }).isDisabled()) &&
        (await b.frame.getByText(/110\s?%/).count()) >= 1,
    ),
    'wheel: weights over 100 — the total said, « Lancer la roue » disabled',
  );
  await weight(1).fill('');
  await weight(2).fill('');
  await weight(0).fill('');
  check(
    await until(async () => !(await b.frame.getByRole('button', { name: 'Lancer la roue' }).isDisabled())),
    'wheel: back to equal shares, it can be launched',
  );

  // ---- the Demi-disque in the Amphithéâtre: the host picks a column, the candidate a seat, the results
  await say(b.frame, '/activity demi-disque amphitheatre');
  const amphi = f => f.locator('svg.disk-board.disk-amphi:not([hidden])');
  check(
    await until(async () => (await amphi(a.frame).count()) === 1, 8000),
    '/activity demi-disque amphitheatre: the amphitheatre for everyone',
  );
  if (await a.frame.getByRole('button', { name: 'Participer' }).count())
    await a.frame.getByRole('button', { name: 'Participer' }).click();
  await b.frame.locator('[name="word"]').fill('La Suisse');
  await amphi(b.frame).locator('[data-seat="30"]').click({ force: true });
  await b.frame.getByRole('button', { name: 'Lancer le tour' }).click();
  check(
    await until(async () => (await text(a.frame.locator('.stage-word'))).includes('La Suisse'), 8000),
    'Amphithéâtre: A sees the word',
  );
  check(
    (await amphi(a.frame).locator('.disk-col-band .disk-band').count()) === 0,
    "Amphithéâtre: the host's column hidden from A",
  );
  await amphi(a.frame).locator('[data-seat="31"]').click({ force: true });
  await a.frame.getByRole('button', { name: 'Valider mon siège' }).click();
  check(
    await until(async () => (await a.frame.locator('.results .result').count()) >= 2, 8000),
    'Amphithéâtre: every candidate validated, the results',
  );
  check(
    await until(async () => (await amphi(a.frame).locator('.disk-col-band .disk-band').count()) === 1),
    "Amphithéâtre: the host's column shown at the reveal",
  );
  await shot(a.page, '10c-amphi-reveal');

  // ---- the host resets the scores: the ranking back to zero
  await a.frame.locator('.drawer-left .tab', { hasText: 'Classement' }).click();
  check(
    await until(async () => Number(await text(a.frame.locator('.rank-row.is-me .rank-score'))) > 0),
    'ranking: A has points before the reset',
  );
  await b.frame.locator('.bar .avatar').click();
  await b.frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
  await b.frame.getByRole('button', { name: 'Réinitialiser la partie' }).click();
  const confirmReset = b.frame.getByRole('alertdialog', { name: 'Réinitialiser la partie ?' });
  check(
    await until(async () => (await confirmReset.count()) === 1),
    '« Réinitialiser la partie » asks for confirmation (ConfirmDialog)',
  );
  await confirmReset.getByRole('button', { name: 'Réinitialiser', exact: true }).click();
  await b.frame.locator('.drawer-right [aria-label="Fermer"]').click();
  check(
    await until(async () => Number(await text(a.frame.locator('.rank-row.is-me .rank-score'))) === 0, 8000),
    "« Réinitialiser la partie »: A's score back to 0",
  );
  await a.frame.locator('.drawer-left .tab', { hasText: 'Chat' }).click();
}
