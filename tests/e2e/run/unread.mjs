// The chat's unread count on the drawer's button (openspec add-unread-badge): during a game, A closes the chat's
// drawer; B's messages are counted on its button, not a system line nor A's own message (written from A's second
// panel); reopening clears it; « Désactivées » hides it. Run after gamesExtras() (B hosts, a game on, A's drawer open).
import { check, shot, until } from '../lib.mjs';
import { say } from './helpers.mjs';

export async function unread({ A, a, b }) {
  const counter = a.frame.locator('.bar .icon-btn .counter');
  const shows = async (text, ms = 8000) =>
    until(async () => (text ? (await counter.textContent()) === text : (await counter.count()) === 0), ms);
  const closeDrawer = async () => {
    await a.frame.locator('.drawer-left [aria-label="Fermer le panneau"]').click();
    await until(async () => !(await a.frame.locator('body.left-open').count()));
  };
  const openDrawer = () =>
    a.frame
      .locator('.bar')
      .getByRole('button', { name: /^Joueurs/ })
      .click();

  await closeDrawer();
  check(await shows(''), 'unread: the drawer just closed, no badge');
  await say(b.frame, 'Tu suis toujours le chat ?');
  await say(b.frame, 'Deux messages pendant ton jeu');
  check(await shows('2'), 'unread: B writes 2 messages, the drawer button shows « 2 »');
  check(
    (await a.frame.locator('.bar').getByRole('button', { name: 'Joueurs, 2 nouveaux messages' }).count()) === 1,
    'unread: the button is read « Joueurs, 2 nouveaux messages »',
  );
  await shot(a.page, '10d-unread-badge');

  // a system line (« … passe à la Roulette. ») then B's third message: 3, not 4
  await say(b.frame, '/activity roulette');
  await until(async () => (await a.frame.locator('.wheel-legend').count()) > 0, 8000);
  await say(b.frame, 'Et un troisième');
  check(await shows('3'), 'unread: a system line is not counted (3 after it and a third message)');

  // A's own message, from a second panel of the same account (the first, hidden, stays connected for 30 s)
  const second = await A.open();
  await second.frame.locator('[name="text"]').waitFor({ timeout: 15000 });
  await say(second.frame, 'Moi, depuis un autre onglet');
  check(
    await until(async () => (await second.frame.locator('.msg', { hasText: 'depuis un autre onglet' }).count()) === 1),
    'unread: A writes from a second panel',
  );
  await second.page.close();
  await a.page.bringToFront();
  await say(b.frame, 'Le quatrième');
  check(await shows('4'), "unread: A's own message is not counted (4 with B's fourth)");

  await openDrawer();
  check(await shows(''), 'unread: reopening the drawer clears the badge');
  await closeDrawer();
  await say(b.frame, 'Encore un');
  check(await shows('1'), 'unread: closed again, only what came since (« 1 »)');

  // « Désactivées » (the Extension tab, kept on the device): no badge
  const notify = v => a.frame.locator('.drawer-right').getByLabel('Notifications').selectOption(v);
  await a.frame.locator('.bar .avatar').click();
  await a.frame.locator('.drawer-right .tab', { hasText: 'Extension' }).click();
  await notify('off');
  await shot(a.page, '10e-unread-setting');
  check(await shows(''), '« Notifications : Désactivées »: the badge goes');
  await a.frame.locator('.drawer-right [aria-label="Fermer"]').click();
  await say(b.frame, 'Tu ne le vois pas');
  await until(async () => (await b.frame.locator('.msg', { hasText: 'Tu ne le vois pas' }).count()) === 1);
  // B's message reached A too (counted once « Complètes » is back, below), and no badge shows meanwhile
  check((await counter.count()) === 0, '« Désactivées »: no badge for a new message');
  await a.frame.locator('.bar .avatar').click();
  await a.frame.locator('.drawer-right .tab', { hasText: 'Extension' }).click();
  await notify('all');
  await a.frame.locator('.drawer-right [aria-label="Fermer"]').click();
  check(await shows('2'), '« Complètes » again: the 2 messages since the drawer closed');
  await openDrawer();
  check(await shows(''), 'unread: the drawer open, no badge');
  await a.frame.locator('.drawer-left .tab', { hasText: 'Chat' }).click();
}
