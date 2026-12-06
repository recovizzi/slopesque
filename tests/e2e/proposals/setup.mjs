// The two players of the Propositions run (Hugo, the host, and Léa) and the steps they share: the app opened, the
// proposition written, its crowns, a Socket.IO connection of a player's own account for the intents the panels do not send.
import { io } from 'socket.io-client';
import { PROTOCOL_VERSION } from '@slopesque/shared';
import { SERVER, check, player, until } from '../lib.mjs';
import { enter } from '../decks/setup.mjs';

export async function openPlayers(key) {
  const H = await player('light'),
    G = await player('light');
  const h = await enter(H, 'Hugo', key);
  const g = await enter(G, 'Léa', key);
  check(
    await until(async () => (await h.frame.locator('.person').count()) === 2),
    'proposals: two players in the room',
  );
  return { H, G, h, g };
}

export const pane = frame => frame.locator('.app-pane[data-app="proposals"]');
export const card = (frame, title) => pane(frame).locator('.proposal-card', { hasText: title });
export const note = loc => loc.locator('.proposal-note').textContent();
export const text = loc => loc.textContent().catch(() => '');

/** The app opened from the launcher, or brought back from the rail when it is already open. */
export async function openApp(frame) {
  const onRail = frame.locator('.app-rail').getByRole('button', { name: /^Propositions/ });
  if (await onRail.count()) await onRail.click();
  else {
    await frame.locator('.app-rail').getByRole('button', { name: 'Applications', exact: true }).click();
    await frame.locator('.launcher').getByRole('button', { name: 'Propositions', exact: true }).click();
  }
  await pane(frame).locator('.proposal-app, .empty-state').first().waitFor({ timeout: 15000 });
}
/** Back to the room (the app stays open). */
export const toRoom = frame =>
  frame
    .locator('.app-rail')
    .getByRole('button', { name: /^Salon/ })
    .click();

/** « Nouvelle proposition » opened (unless the editor is), the title and the body typed, then `@name` taken from the suggestions. */
export async function write(frame, title, body, mentioned) {
  const app = pane(frame);
  if (!(await app.locator('.proposal-top-title').count()))
    await app.getByRole('button', { name: 'Nouvelle proposition' }).first().click();
  await app.getByPlaceholder('Titre (obligatoire)').fill(title);
  const ed = app.locator('.rt-editor');
  await ed.click();
  await ed.pressSequentially(body);
  if (mentioned) {
    await ed.pressSequentially(` @${mentioned.slice(0, 2)}`);
    await frame.locator('.emoji-suggest li').first().waitFor();
    await ed.press('Tab');
  }
}
/** « Publier » clicked, the list back. */
export async function publish(frame) {
  await pane(frame).getByRole('button', { name: 'Publier', exact: true }).click();
  await pane(frame).locator('.proposal-app').waitFor();
}
/** My crowns on `title`, by the keys: the digit, then Entrée gives it. */
export async function rate(frame, title, digit, scope = pane(frame)) {
  const s = scope.getByRole('slider', { name: `Ton envie pour « ${title} »` });
  await s.focus();
  await s.press(digit);
  await s.press('Enter');
}
/** The reader closed. */
export async function closeReader(p) {
  await p.frame
    .locator('.reader')
    .getByRole('button', { name: 'Fermer' })
    .click()
    .catch(() => p.page.keyboard.press('Escape'));
  await p.frame.locator('.reader').waitFor({ state: 'detached' });
}
/** The cards and intertitles of the list, in order: their titles, and « — » for the intertitle. */
export const order = frame =>
  pane(frame)
    .locator('.proposal-card, .proposal-section')
    .evaluateAll(els =>
      els.map(e => (e.classList.contains('proposal-section') ? '—' : e.querySelector('.proposal-title')?.textContent)),
    );

/** A Socket.IO connection of the player's own account (his panel's code), in the room `key`. */
export async function connectAs(P, key) {
  const { 'slp-device': device } = await P.sw.evaluate(() => chrome.storage.local.get('slp-device'));
  const s = io(SERVER, {
    auth: { code: device.code, protocol: PROTOCOL_VERSION, version: '0.1.0' },
    transports: ['websocket'],
    forceNew: true,
  });
  await new Promise(r => s.once('hello', r));
  const joined = await s.emitWithAck('room:join', { key, after: null });
  if (!joined.ok) throw new Error(joined.error);
  return s;
}
