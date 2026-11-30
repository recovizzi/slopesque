// Jalon 4: commands (/hote refused while the host is here, the role given), a vote accepted, social credit.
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
  // ---- /hote while A, the host, is here: said to B only, nothing in the chat; then A gives B the role
  const lines = frame => frame.locator('.msg').count();
  const [aLines, bLines] = [await lines(a.frame), await lines(b.frame)];
  await say(b.frame, '/hote');
  check(
    await until(
      async () =>
        (
          await b.frame
            .locator('.chat-note')
            .textContent()
            .catch(() => '')
        ).includes("L'hôte est là : tu pourras prendre sa place s'il est absent depuis 5 min."),
      8000,
    ),
    '/hote while the host is here: why, said to B only',
  );
  check((await lines(b.frame)) === bLines, '/hote refused: nothing in the chat');
  await shot(b.page, '07-host-refused');
  await a.frame.locator('.person', { hasText: 'Hugo' }).getByRole('button', { name: "Donner le rôle d'hôte" }).click();
  check(
    await until(
      async () =>
        (await a.frame.locator('.person', { hasText: 'Hugo' }).getByText('hôte').count()) === 1 &&
        (await lines(a.frame)) > aLines,
      8000,
    ),
    'A gives the role: B becomes the host',
  );
  check(
    (await lines(a.frame)) === aLines + 1 &&
      /devient l'hôte\.$/.test(await a.frame.locator('.msg').last().textContent()),
    "the room's only new line: the role given (nothing from /hote)",
  );
  // ---- a vote accepted: A (no longer the host) proposes the Chat, B votes yes
  await say(a.frame, '/activity chat');
  const vote = b.frame.locator('.msg.vote.is-open');
  check(
    (await until(async () => (await vote.count()) === 1, 8000)) && /propose/.test(await vote.textContent()),
    '/activity by a player: a vote in the chat, for B too',
  );
  await shot(b.page, '07-vote');
  await vote.getByRole('button', { name: 'Oui' }).click();
  check(
    await until(async () => (await a.frame.locator('.msg.vote .vote-result.ok').count()) === 1),
    'vote: everyone voted yes, « Accepté »',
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
  // « menu » first after « /activity »: taken with Entrée, the window at once (A is not the host: his choice, a vote)
  await a.frame.locator('[name="text"]').fill('/activity ');
  check(
    await until(async () =>
      /^menu/.test(
        await a.frame
          .locator('.emoji-suggest li')
          .first()
          .textContent()
          .catch(() => ''),
      ),
    ),
    '/activity : « menu » suggested first',
  );
  await shot(a.page, '08-activity-menu-suggested');
  await a.frame.locator('[name="text"]').press('Enter');
  check(
    await until(async () => (await a.frame.locator('.act-tile').count()) === 6),
    '/activity menu: Entrée opens the window of the activities',
  );
  check(
    (await a.frame.locator('[name="text"]').inputValue()) === '' &&
      /proposé au vote/.test(await a.frame.locator('.act-how').textContent()),
    '/activity menu: the field emptied; not the host, his choice goes to a vote',
  );
  await a.frame.locator('.act-picker [aria-label="Fermer"]').click();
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
