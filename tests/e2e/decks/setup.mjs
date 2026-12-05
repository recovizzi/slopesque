// The two players of the Paquets de cartes run (Hugo, the host, and Léa) in the room, its key in their lists (as
// members: what the host's lists show), and the steps they share: the app opened, the shots in light and dark.
import { check, player, shot, until } from '../lib.mjs';
import { scheme } from '../run/helpers.mjs';

export async function enter(p, name, key) {
  const { page, frame } = await p.open();
  await frame.locator('.room-card.welcome').waitFor();
  await frame.getByRole('button', { name: 'Continuer avec ce code' }).click();
  await frame.getByRole('button', { name: 'Choisir un salon' }).click();
  await frame.getByRole('button', { name: '+ Ajouter' }).click();
  await frame.locator('[name="roomKey"]').fill(key);
  await frame.locator('.modal').getByRole('button', { name: 'Ajouter' }).click();
  await frame.locator('.room-row', { hasText: key }).getByRole('button', { name: 'Rejoindre' }).click();
  await frame.locator('.chat-stage .chat').waitFor();
  await frame
    .locator('.backdrop')
    .click({ force: true })
    .catch(() => {});
  await frame.locator('.bar .avatar').click();
  await until(async () => (await frame.locator('.drawer-right [name="pseudo"]').inputValue()) !== '');
  await frame.locator('.drawer-right [name="pseudo"]').fill(name);
  await frame.locator('.drawer-right [name="pseudo"]').press('Enter');
  await frame.locator('.drawer-right [aria-label="Fermer"]').click();
  return { page, frame };
}

export async function openPlayers(key) {
  const H = await player('light'),
    G = await player('light');
  const h = await enter(H, 'Hugo', key); // the first in the room: its host
  const g = await enter(G, 'Léa', key);
  check(await until(async () => (await h.frame.locator('.person').count()) === 2), 'decks: two players in the room');
  return { H, G, h, g };
}

export const pane = frame => frame.locator('.app-pane[data-app="decks"]');
/** The app opened from the launcher, or brought back from the rail when it is already open. */
export async function openApp(frame) {
  const onRail = frame.locator('.app-rail').getByRole('button', { name: /^Paquets de cartes/ });
  if (await onRail.count()) await onRail.click();
  else {
    await frame.locator('.app-rail').getByRole('button', { name: 'Applications', exact: true }).click();
    await frame.locator('.launcher').getByRole('button', { name: 'Paquets de cartes', exact: true }).click();
  }
  await pane(frame).locator('.dk-app').waitFor();
}
/** Back to the room (the app stays open). */
export const toRoom = frame =>
  frame
    .locator('.app-rail')
    .getByRole('button', { name: /^Salon/ })
    .click();

/** The shot in light then dark. */
export async function both(p, name) {
  await p.page.mouse.move(0, 0);
  await shot(p.page, name);
  await scheme(p, 'dark');
  await shot(p.page, `${name}-dark`);
  await scheme(p, 'light');
}

/** The same screens at 360 px: a second panel of the player, `go` brings each one (its name), shot light and dark. */
export async function narrow(P, steps) {
  const small = await P.open({ w: 360, h: 620 });
  const p = { ...P, page: small.page, frame: small.frame };
  for (const [name, go] of steps) {
    await go(small.frame);
    await small.page.waitForTimeout(400);
    await both(p, `${name}-360`);
  }
  await small.page.close();
}

/** A PNG dragged over `zone` then dropped on it (`during`: while it is over); whether the zone showed its hint. */
export async function dropFile(frame, zone, name, buffer, during = async () => {}) {
  const dt = await frame.evaluateHandle(
    ([name, b64]) => {
      const t = new DataTransfer();
      t.items.add(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], name, { type: 'image/png' }));
      return t;
    },
    [name, buffer.toString('base64')],
  );
  await zone.dispatchEvent('dragover', { dataTransfer: dt });
  const hinted = await until(async () => zone.evaluate(e => e.classList.contains('is-drop')));
  await during();
  await zone.dispatchEvent('drop', { dataTransfer: dt });
  return hinted;
}
/** A PNG pasted (Ctrl+V) where the focus is, as the browser does (<body> when nothing has it). */
export const pasteFile = (frame, name, buffer) =>
  frame.evaluate(
    ([name, b64]) => {
      const t = new DataTransfer();
      t.items.add(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], name, { type: 'image/png' }));
      const at = document.activeElement ?? document.body;
      at.dispatchEvent(new ClipboardEvent('paste', { clipboardData: t, bubbles: true, cancelable: true }));
    },
    [name, buffer.toString('base64')],
  );
