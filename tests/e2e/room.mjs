// What every suite does first: a room made by the admin, players entering it, and the way a suite ends.
import { admin, check, failures, player, stopServer, until } from './lib.mjs';

/** A room made by the admin console: its key. */
export const createRoom = name => admin('rooms:create', '--name', name).match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)[0];

/** From the first launch (the code kept) to the room `key` open in `frame`, its drawers closed. `typed`: the key as
 *  the player writes it (the room's row shows the canonical one). */
export async function joinRoom(frame, key, typed = key) {
  await frame.locator('.room-card.welcome').waitFor();
  await frame.getByRole('button', { name: 'Continuer avec ce code' }).click();
  await joinFromList(frame, key, typed);
}

/** The room added to the list and joined, from the list's empty state. */
export async function joinFromList(frame, key, typed = key) {
  await frame.getByRole('button', { name: 'Choisir un salon' }).click();
  await frame.getByRole('button', { name: '+ Ajouter' }).click();
  await frame.locator('[name="roomKey"]').fill(typed);
  await frame.locator('.modal').getByRole('button', { name: 'Ajouter' }).click();
  await frame.locator('.room-row', { hasText: key }).getByRole('button', { name: 'Rejoindre' }).click();
  await frame.locator('.chat-stage .chat').waitFor();
  await frame
    .locator('.backdrop')
    .click({ force: true })
    .catch(() => {});
}

/** A new player `P` in the room `key`, called `name` (his pseudo set in the profile drawer). */
export async function enter(P, name, key) {
  const { page, frame } = await P.open();
  await joinRoom(frame, key);
  await frame.locator('.bar .avatar').click();
  await until(async () => (await frame.locator('.drawer-right [name="pseudo"]').inputValue()) !== '');
  await frame.locator('.drawer-right [name="pseudo"]').fill(name);
  await frame.locator('.drawer-right [name="pseudo"]').press('Enter');
  await frame.locator('.drawer-right [aria-label="Fermer"]').click();
  return { page, frame };
}

/** Hugo (the first in the room: its host) and Léa, in the colour schemes given. `label`: said by the check that both
 *  are there; `prepare(H, G)` runs once their browsers are open, before they enter. */
export async function openPair(key, { label = 'two players in the room', schemes = ['light', 'light'], prepare } = {}) {
  const H = await player(schemes[0]),
    G = await player(schemes[1]);
  await prepare?.(H, G);
  const h = await enter(H, 'Hugo', key);
  const g = await enter(G, 'Léa', key);
  check(await until(async () => (await h.frame.locator('.person').count()) === 2), label);
  return { H, G, h, g };
}

/** One player in the room `key`, with the pseudo he has by default. */
export async function openSolo(key, scheme = 'light') {
  const A = await player(scheme);
  const { page, frame } = await A.open();
  await joinRoom(frame, key);
  return { A, page, frame };
}

/** The suite's end: the players' browsers closed, the server stopped, the failures counted. */
export async function finish(...players) {
  for (const p of players) await p.close();
  await stopServer();
  console.log(failures() ? `\n${failures()} échec(s).` : '\nTout est bon.');
  process.exit(failures() ? 1 : 0);
}
