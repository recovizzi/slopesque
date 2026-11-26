// Jalon 4: commands, votes, social credit.
import { check, shot, until } from '../lib.mjs';
import { say } from './helpers.mjs';

export async function commands({ a, b }) {
  // ---- jalon 4: commands, votes, social credit
  await b.frame.locator('[name="text"]').fill('/');
  check(
    await until(async () => (await b.frame.locator('.emoji-suggest li').count()) === 5),
    'commands: « / » lists /activity, /hote, /credit-social, /kick, /effet',
  );
  await b.frame.locator('[name="text"]').fill('');
  await say(b.frame, '/hote');
  const vote = a.frame.locator('.msg.vote.is-open');
  check(
    (await until(async () => (await vote.count()) === 1, 8000)) &&
      (await vote.textContent()).includes("demande à devenir l'hôte"),
    '/hote: a vote in the chat, for A too',
  );
  await shot(a.page, '07-vote');
  await vote.getByRole('button', { name: 'Oui' }).click();
  check(
    await until(
      async () => (await a.frame.locator('.person', { hasText: 'Hugo' }).getByText('hôte').count()) === 1,
      8000,
    ),
    'vote: everyone voted yes, B becomes the host',
  );
  check(
    await until(async () => (await a.frame.locator('.msg.vote .vote-result.ok').count()) === 1),
    'vote: « Accepté »',
  );
  await say(a.frame, '/credit-social');
  const modal = a.frame.locator('.modal.credit-modal');
  await modal.locator('.credit-row', { hasText: 'Hugo' }).click();
  await modal.locator('[name="creditAmount"]').fill('20');
  check(
    (await modal.locator('.credit-apply[data-v="1"] .hiero[data-glyph="1304f"]').count()) === 1,
    'credit: +20 shows its hieroglyph (liesse)',
  );
  await modal.locator('.credit-apply[data-v="1"]').click();
  check(
    await until(
      async () =>
        (
          await b.frame
            .locator('.msg.credit')
            .textContent()
            .catch(() => '')
        ).includes('accorde 20 crédits sociaux à Toi'),
      8000,
    ),
    'credit: said in the chat, B sees it',
  );
  check(
    await until(
      async () =>
        (await a.frame.locator('.person', { hasText: 'Hugo' }).locator('.credit-badge').textContent()) === '+20',
    ),
    "credit: B's badge +20 in the players",
  );
  await a.frame.locator('[name="text"]').fill('/credit-social hu');
  check(
    await until(async () =>
      (
        await a.frame
          .locator('.emoji-suggest li')
          .first()
          .textContent()
          .catch(() => '')
      ).includes('Hugo'),
    ),
    '/credit-social: the players suggested as I type',
  );
  await say(a.frame, '/credit-social Hugo + 5');
  check(
    await until(
      async () =>
        (await a.frame.locator('.person', { hasText: 'Hugo' }).locator('.credit-badge').textContent()) === '+25',
    ),
    '/credit-social Hugo + 5: given at once, without the window',
  );
  await a.frame.locator('[name="text"]').fill('/activity car');
  check(
    await until(async () =>
      (
        await a.frame
          .locator('.emoji-suggest li')
          .first()
          .textContent()
          .catch(() => '')
      ).includes('cartes'),
    ),
    '/activity: the activities suggested as I type',
  );
  await a.frame.locator('[name="text"]').fill('');
  await say(a.frame, '/activity');
  check(
    await until(async () => (await a.frame.locator('.act-tile').count()) === 6),
    '/activity: the six kinds of activity',
  );
  await shot(a.page, '08-activity');
  await a.frame.locator('.act-picker [aria-label="Fermer"]').click();
  await say(a.frame, '/nimporte');
  check(
    await until(async () =>
      (
        await a.frame
          .locator('.chat-note')
          .textContent()
          .catch(() => '')
      ).includes('Commande inconnue'),
    ),
    'an unknown command: said to me only',
  );
}
