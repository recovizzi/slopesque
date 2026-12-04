// End-to-end, a table full of players (openspec: fix-seating-order, « Une table complète : attendre une place », « Un
// autre nombre de places »): three more players — Socket.IO connections of new accounts, seated by the very intent the
// button sends — fill a Trou du cul at 3. Before the first deal my « Prendre une place » adds a fourth seat at once;
// the host's 3 seats then remove the seat I left (no neutral robot left). During the round: « Attendre une place », the
// wait said in my bar and in the chat, « Ne plus attendre », waiting again; the round over, its results shown: still
// waiting; « Distribuer »: I sit, dealt in.
import { newCode } from '@slopesque/engines';
import { PROTOCOL_VERSION } from '@slopesque/shared';
import { io } from 'socket.io-client';
import { SERVER, check, shot, until } from '../lib.mjs';

/** A new account in the room, seated at the table. */
async function seated(key) {
  const s = io(SERVER, {
    auth: { code: newCode(), protocol: PROTOCOL_VERSION, version: '0.1.0' },
    transports: ['websocket'],
    forceNew: true,
  });
  await new Promise(r => s.once('hello', r));
  const joined = await s.emitWithAck('room:join', { key, after: null });
  if (!joined.ok) throw new Error(joined.error);
  const sat = await s.emitWithAck('table:join', {});
  if (!sat.ok || sat.value !== 'ok') throw new Error(`table:join: ${JSON.stringify(sat)}`);
  return s;
}

export async function waitForSeat(page, frame, key) {
  const say = async line => {
    await frame.locator('[data-name="text"]').fill(line);
    await frame.locator('[data-name="text"]').press('Enter');
  };
  const chat = words => frame.locator('.msg.sys', { hasText: words }).count(),
    join = frame.locator('.cg-watch [data-action="table-join"]'),
    leave = frame.locator('[data-action="table-leave"]'),
    bar = frame.locator('.cg-watch[data-waiting]'),
    label = async () => (await join.count()) && ((await join.textContent()) ?? '');
  await say('/activity cartes tdc 3');
  await until(async () => (await frame.locator('[data-action="cards-deal"]').count()) === 1, 8000);
  if (await leave.count()) await leave.first().click();
  const others = [];
  for (let i = 0; i < 3; i++) others.push(await seated(key));

  // before the first deal: a table full of players takes one more seat at once
  check(
    await until(async () => String(await label()).includes('Prendre une place')),
    `a Trou du cul at 3 full of players, before the deal: « Prendre une place » (${await label()})`,
  );
  await join.click();
  check(
    await until(async () => (await chat('La table passe à 4 places')) > 0 && (await leave.count()) > 0),
    'before the first deal: « Prendre une place » adds a 4th seat at once, said in the chat',
  );
  await leave.first().click();
  // the host's 3 seats: the seat I left goes (no neutral robot left), the players keep theirs
  await frame.locator('.bar .avatar').click();
  await frame.locator('.drawer-right .tab', { hasText: 'Partie' }).click();
  const drawer = frame.locator('.drawer-right');
  await drawer.getByLabel('Joueurs').selectOption('3');
  await until(async () => (await drawer.getByLabel('Joueurs').inputValue()) === '3');
  await frame.locator('.drawer-right [aria-label="Fermer"]').click();
  check(
    await until(async () => ((await frame.locator('.cg-pile-text').textContent()) ?? '').startsWith('3 joueurs sur 3')),
    `3 seats again: the seat I left removed, the three players kept (${await frame.locator('.cg-pile-text').textContent()})`,
  );

  // during the round: wait for the next one, stop waiting, wait again
  await frame.locator('[data-action="cards-deal"]').click();
  check(
    await until(async () => String(await label()).includes('Attendre une place'), 8000),
    `the round dealt, no robot's seat: « Attendre une place » (${await label()})`,
  );
  await join.click();
  check(
    await until(
      async () =>
        (await bar.count()) === 1 &&
        ((await bar.textContent()) ?? '').includes("Tu attends une place : tu t'assiéras à la manche suivante.") &&
        (await chat('attend une place à la table')) > 0,
    ),
    'waiting: my bar says it (the next round), the chat tells everyone',
  );
  await shot(page, '25-tdc-waiting');
  await bar.locator('[data-action="table-unwait"]').click();
  check(
    await until(async () => (await bar.count()) === 0 && (await join.count()) === 1),
    '« Ne plus attendre »: watching again, « Attendre une place »',
  );
  await join.click();
  await bar.waitFor();

  // the three leave: the robots end the round; its results shown, I still wait; the next round seats me
  for (const s of others) await s.emitWithAck('table:leave', {});
  check(
    (await until(async () => (await frame.locator('.cg-results').count()) === 1, 60000)) && (await bar.count()) === 1,
    'the round over, its results shown: still waiting (a seat freed during a round waits for the next one)',
  );
  await frame.locator('[data-action="cards-deal"]').click();
  check(
    await until(
      async () =>
        (await bar.count()) === 0 &&
        (await frame.locator('.cg-hand .in-hand').count()) > 0 &&
        (await chat('qui attendait, prend la place')) > 0,
      10000,
    ),
    '« Distribuer »: seated at the next round, dealt in (said in the chat)',
  );
  for (const s of others) s.disconnect();
  await leave
    .first()
    .click()
    .catch(() => {});
}
