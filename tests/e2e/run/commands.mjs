// Jalon 4: commands (only those serving here: /hote refused while the host is here, /kick outside a card round — openspec
// update-chat-commands, decision 10), the role given, the window on a game written without its number (decision 12),
// a vote accepted that carries the game's number of players, social credit.
import { check, shot, until } from '../lib.mjs';
import { activityWindow } from './activity-window.mjs';
import { say } from './helpers.mjs';
import { fieldValue } from '../field.mjs';

const note = frame =>
  frame
    .locator('.chat-note')
    .textContent()
    .catch(() => '');

export async function commands({ A, a, b }) {
  // ---- jalon 4: commands, votes, social credit
  await b.frame.locator('[data-name="text"]').fill('/');
  const listed = () => b.frame.locator('.emoji-suggest li .sg-code').allTextContents();
  check(
    await until(async () => (await listed()).join(' ') === '/activity /apps /credit-social /effet'),
    'commands: « / » lists only what serves here — /activity, /apps, /credit-social, /effet (no /hote: A hosts, here; no /kick)',
  );
  await shot(b.page, '07-commands-here');
  await b.frame.locator('[data-name="text"]').fill('');
  const silent = await b.frame.locator('.msg').count();
  await say(b.frame, '/kick');
  check(
    await until(async () => (await note(b.frame)).includes('/kick ne sert que pendant une partie de cartes.'), 8000),
    '/kick outside a card round: refused with its reason, to B only',
  );
  check((await b.frame.locator('.msg').count()) === silent, '/kick refused: nothing in the chat');
  await shot(b.page, '07-kick-refused');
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
  // ---- the Chat, played: choosing it again changes nothing — said to A, no vote
  await say(a.frame, '/activity chat');
  check(
    await until(async () => (await note(a.frame)).includes('Déjà en cours : Chat.'), 8000),
    '/activity chat at the Chat: « Déjà en cours », no vote',
  );
  // ---- /activity poker: the window on the game, its number to choose; the games aligned (activity-window.mjs)
  await activityWindow({ A, a, b });
  // ---- a vote accepted: A (no longer the host) proposes the Texas Hold'em at 4 from the window, B votes yes
  await say(a.frame, '/activity');
  await a.frame.locator('.act-tile', { hasText: 'Cartes' }).click();
  const holdem = a.frame.locator('.act-format-row', { hasText: "Texas Hold'em" });
  await holdem.locator('[data-seats="4"]').click();
  await shot(a.page, '07-activity-seats');
  await holdem.locator('.act-format').click();
  const vote = b.frame.locator('.msg.vote.is-open');
  check(
    (await until(async () => (await vote.count()) === 1, 8000)) &&
      /propose de passer à Texas Hold'em à 4/.test(await vote.textContent()),
    "/activity by a player: a vote in the chat, for B too, with the game's number of players (Texas Hold'em à 4)",
  );
  await shot(b.page, '07-vote');
  await vote.getByRole('button', { name: 'Oui' }).click();
  check(
    await until(async () => (await a.frame.locator('.msg.vote .vote-result.ok').count()) === 1),
    'vote: everyone voted yes, « Accepté »',
  );
  check(
    await until(
      async () =>
        (await b.frame
          .locator('.cg-title')
          .textContent()
          .catch(() => '')) === "Texas Hold'em à 4",
    ),
    "vote accepted: the Texas Hold'em's table at 4",
  );
  await b.frame.locator('[data-name="text"]').fill('/');
  check(
    await until(async () => (await listed()).join(' ') === '/activity /apps /credit-social /effet'),
    'commands: B, the host now, is not offered /hote',
  );
  await say(b.frame, '/activity chat');
  check(
    await until(async () => (await b.frame.locator('.chat-stage .chat').count()) === 1, 8000),
    'the host goes back to the Chat at once',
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
  await a.frame.locator('[data-name="text"]').fill('/credit-social hu');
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
  await a.frame.locator('[data-name="text"]').fill('/activity car');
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
  await a.frame.locator('[data-name="text"]').fill('/activity ');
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
  await a.frame.locator('[data-name="text"]').press('Enter');
  check(
    await until(async () => (await a.frame.locator('.act-tile').count()) === 4),
    '/activity menu: Entrée opens the window of the activities',
  );
  check(
    (await fieldValue(a.frame.locator('[data-name="text"]'))) === '' &&
      /proposé au vote/.test(await a.frame.locator('.act-how').textContent()),
    '/activity menu: the field emptied; not the host, his choice goes to a vote',
  );
  await a.frame.locator('.act-picker [aria-label="Fermer"]').click();
  await a.frame.locator('[data-name="text"]').fill('');
  await say(a.frame, '/activity');
  check(
    await until(async () => (await a.frame.locator('.act-tile').count()) === 4),
    '/activity: the four kinds of activity',
  );
  await shot(a.page, '08-activity');
  await a.frame.locator('.act-picker [aria-label="Fermer"]').click();
  await say(a.frame, '/nimporte');
  check(
    await until(async () =>
      (await note(a.frame)).includes(
        'Commande inconnue : /nimporte. Commandes : /activity, /apps, /credit-social, /effet.',
      ),
    ),
    'an unknown command: said to me only, with the commands serving here',
  );
}
