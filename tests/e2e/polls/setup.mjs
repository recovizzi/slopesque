// The two players of the poll run (Hugo, the host, and Léa) in the room, and a sticker in the room's library.
import { SERVER, check, player, until } from '../lib.mjs';
import { png } from '../run/helpers.mjs';

// no GIF key in the tests: the host's GIF comes from his recent ones (as after sending it), served here (a picture)
const GIF = {
  id: 'e2e-gif',
  provider: 'KLIPY',
  url: 'https://static.klipy.com/e2e/lapin.gif',
  w: 160,
  h: 120,
  title: 'Un lapin',
};

async function enter(p, name, key, gif) {
  await p.ctx.route('https://static.klipy.com/**', r => r.fulfill({ contentType: 'image/png', body: gif.bytes }));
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
  const gif = { bytes: null };
  const H = await player('light'),
    G = await player('dark');
  await H.sw.evaluate(
    ([s, g]) => chrome.storage.local.set({ 'slp-device': { server: s, gifRecent: [g] } }),
    [SERVER, GIF],
  );
  const h = await enter(H, 'Hugo', key, gif); // the first in the room: its host, who writes the polls
  const g = await enter(G, 'Léa', key, gif);
  check(await until(async () => (await h.frame.locator('.person').count()) === 2), 'two players in the room');

  gif.bytes = await png(h.frame, 160, 120, '#ffd166');

  // a sticker in the room's library (made from the chat), for a choice
  await h.frame.locator('[aria-label="Fichier, sticker, GIF, emoji"]').click();
  const [chooser] = await Promise.all([
    h.page.waitForEvent('filechooser'),
    h.frame.getByRole('menuitem', { name: 'Fichier' }).click(),
  ]);
  await chooser.setFiles({ name: 'Pouce.png', mimeType: 'image/png', buffer: await png(h.frame, 300, 300, '#06d6a0') });
  await h.frame.locator('.chat-panel.upload .upload-choice').waitFor();
  await h.frame.getByRole('button', { name: /^Sticker/ }).click();
  await until(async () => (await h.frame.locator('.attach-bar img').count()) === 1, 8000);
  await h.frame.locator('[data-name="text"]').press('Enter');
  check(
    await until(async () => (await g.frame.locator('.msg img.msg-sticker').count()) === 1, 8000),
    "a sticker in the room's library",
  );
  return { H, G, h, g };
}
