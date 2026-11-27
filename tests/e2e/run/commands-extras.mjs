// The commands' details (openspec: chat-activity, Commandes, Votes, Crédit social): an activity proposed by a player who
// isn't the host (a vote, refused on a tie), a credit taken back (−), never to oneself, reset by the admin console. B
// hosts since the /hote vote.
import { admin, check, until } from '../lib.mjs';
import { say } from './helpers.mjs';

export async function commandsExtras({ a, b, key }) {
  // ---- A (not the host) asks for the Roulette, written out: a vote, not the activity
  await say(a.frame, '/activity roulette');
  const vote = b.frame.locator('.msg.vote.is-open');
  check(
    (await until(async () => (await vote.count()) === 1, 8000)) && /propose/.test(await vote.textContent()),
    '/activity by a player: a vote « … propose … » for everyone, nothing changed yet',
  );
  check(
    (await a.frame.locator('[data-wh="label"]').count()) === 0 &&
      (await a.frame.locator('.wheel-legend').count()) === 0,
    '/activity by a player: the activity waits for the vote',
  );
  await vote.getByRole('button', { name: 'Non' }).click();
  check(
    await until(
      async () =>
        (
          await a.frame
            .locator('.msg.vote .vote-result.ko')
            .last()
            .textContent()
            .catch(() => '')
        ).includes('Refusé'),
      8000,
    ),
    'vote: one yes, one no — « Refusé » (a tie is refused)',
  );
  check(
    (await a.frame.locator('.chat-stage .chat').count()) === 1,
    'vote refused: still the Chat, the Roulette not started',
  );

  // ---- the social credit: my own row can't be chosen; − takes credit back, said in red
  await say(a.frame, '/credit-social');
  const modal = a.frame.locator('.modal.credit-modal');
  await modal.waitFor();
  check(
    await until(
      async () =>
        (await modal.locator('.credit-row button:disabled').count()) === 1 &&
        (await modal.locator('.credit-row button:disabled').getAttribute('title')) ===
          'Impossible de se donner du crédit',
    ),
    '/credit-social: my own row greyed, not to be chosen',
  );
  await modal.locator('.credit-row', { hasText: 'Hugo' }).click();
  await modal.locator('[name="creditAmount"]').fill('10');
  await modal.locator('.credit-apply[data-v="-1"]').click();
  check(
    await until(
      async () =>
        (
          await b.frame
            .locator('.msg.credit')
            .last()
            .textContent()
            .catch(() => '')
        ).includes('retire 10 crédits sociaux à Toi'),
      8000,
    ),
    'credit −10: said in the chat (« retire 10 crédits sociaux »)',
  );
  check(
    await until(
      async () =>
        (await a.frame.locator('.person', { hasText: 'Hugo' }).locator('.credit-badge').textContent()) === '+15',
    ),
    "credit −10: B's badge from +25 to +15",
  );

  // ---- the admin console resets the room's social credit: the players see it at once
  admin('credit:reset', key, '--yes');
  check(
    await until(async () =>
      /^0?$/.test(
        await a.frame
          .locator('.person', { hasText: 'Hugo' })
          .locator('.credit-badge')
          .textContent({ timeout: 500 })
          .catch(() => ''),
      ),
    ),
    "admin credit:reset: B's badge back to 0 for A, at once",
  );
}
