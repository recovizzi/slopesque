// Jalon 2: first launch, a room made by the admin, text chat (link, reply, reaction), presence.
import { SERVER, check, player, shot, until } from '../lib.mjs';

async function enter(p, name, key) {
  const { page, frame } = await p.open();
  const welcome = frame.locator('.room-card.welcome');
  await welcome.waitFor();
  const code = (await welcome.locator('.code-text').textContent()).trim();
  check(
    /^[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){3}$/.test(code),
    `${name}: the first launch shows a code drawn at random (${code})`,
  );
  if (name === 'A') {
    // A arrives with the default address: he types the server's on the first launch
    await welcome.locator('[name="server"]').fill(SERVER);
    await welcome.getByRole('button', { name: 'Vérifier' }).click();
    check(
      await until(async () => (await welcome.getByText('Serveur joignable ✓').count()) === 1),
      "A: the server's address typed and checked on the first launch",
    );
    await shot(page, '01-welcome');
  }
  await welcome.getByRole('button', { name: 'Continuer avec ce code' }).click();
  await frame.getByText('Aucun salon').waitFor();
  check(true, `${name}: no room yet: « Aucun salon »`);
  await frame.getByRole('button', { name: 'Choisir un salon' }).click();
  await frame.getByRole('button', { name: '+ Ajouter' }).click();
  await frame.locator('[name="roomKey"]').fill(key.toLowerCase().replace('-', ' '));
  await frame.locator('.modal').getByRole('button', { name: 'Ajouter' }).click();
  await frame.locator('.room-row', { hasText: key }).getByRole('button', { name: 'Rejoindre' }).click();
  await frame.locator('.chat-stage .chat').waitFor();
  await frame
    .locator('.backdrop')
    .click({ force: true })
    .catch(() => {});
  // a pseudo, so the chat says who is who
  await frame.locator('.bar .avatar').click();
  check(
    await until(async () => (await frame.locator('.drawer-right [name="pseudo"]').inputValue()) !== ''),
    `${name}: the pseudo shown at the first opening of Profil`,
  );
  await frame.locator('.drawer-right [name="pseudo"]').fill(name === 'A' ? 'Léa' : 'Hugo');
  await frame.locator('.drawer-right [name="pseudo"]').press('Enter');
  await frame.locator('.drawer-right [aria-label="Fermer"]').click();
  return { page, frame, code };
}

// Opens both players on the room `key`; returns the players and their pages, to pass to the next steps.
export async function chat({ key }) {
  const A = await player('light', { presetServer: false }),
    B = await player('dark');
  const a = await enter(A, 'A', key);
  check(
    await until(async () => (await a.frame.getByText('Début de la conversation').count()) === 1),
    'A: a new room: « Début de la conversation »',
  );
  check(
    await until(async () => (await a.frame.locator('.person', { hasText: 'hôte' }).count()) === 1),
    'A: the first player hosts the room',
  );
  const b = await enter(B, 'B', key);
  check(await until(async () => (await a.frame.locator('.person').count()) === 2), 'A sees B in the players');
  check(
    await until(async () => (await a.frame.locator('.person', { hasText: 'Hugo' }).count()) === 1),
    "A sees B's pseudo as soon as B changes it",
  );

  await a.frame.locator('[name="text"]').fill('salut, les règles : example.com/regles :rire:');
  await a.frame.locator('[name="text"]').press('Enter');
  const got = b.frame.locator('.msg', { hasText: 'salut, les règles' });
  check(await until(async () => (await got.count()) === 1), "B receives A's message");
  check((await got.locator('a.msg-link[href="https://example.com/regles"]').count()) === 1, 'the address is a link');
  check((await got.textContent()).includes('😂'), 'the :rire: code became its emoji');

  await got.locator('.msg-body').hover();
  await got.locator('.react-reply').click();
  await b.frame.locator('[name="text"]').fill('merci !');
  await b.frame.locator('[name="text"]').press('Enter');
  const reply = a.frame.locator('.msg.is-reply', { hasText: 'merci' });
  check(
    (await until(async () => (await reply.count()) === 1)) &&
      (await reply.locator('.reply-ref').textContent()).includes('salut'),
    "A sees B's reply with its quote",
  );
  await reply.locator('.reply-ref').hover();
  check(
    await until(async () =>
      (
        await a.frame
          .locator('.quote-pop:not([hidden])')
          .textContent()
          .catch(() => '')
      ).includes('example.com/regles'),
    ),
    'hovering the quote: the message quoted, whole, in a bubble',
  );
  await a.frame.locator('[name="text"]').hover();

  await a.frame.locator('.msg', { hasText: 'merci' }).locator('.msg-body').dblclick();
  check(
    await until(async () => (await b.frame.locator('.msg', { hasText: 'merci' }).locator('.reaction').count()) === 1),
    'a double click reacts; B sees the reaction',
  );
  await shot(a.page, '02-chat-light');
  await shot(b.page, '03-chat-dark');
  return { A, B, a, b, key };
}
