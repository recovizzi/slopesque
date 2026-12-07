// The two players of the poll run (Hugo, the host, and Léa) in the room, and a sticker in the room's library.
import { SERVER, check, until } from '../lib.mjs';
import { openPair } from '../room.mjs';
import { png } from '../page.mjs';

// no GIF key in the tests: the host's GIF comes from his recent ones (as after sending it), served here (a picture)
const GIF = {
  id: 'e2e-gif',
  provider: 'KLIPY',
  url: 'https://static.klipy.com/e2e/lapin.gif',
  w: 160,
  h: 120,
  title: 'Un lapin',
};

export async function openPlayers(key) {
  const gif = { bytes: null };
  const { H, G, h, g } = await openPair(key, {
    schemes: ['light', 'dark'],
    prepare: async (H, G) => {
      await H.sw.evaluate(
        ([s, g]) => chrome.storage.local.set({ 'slp-device': { server: s, gifRecent: [g] } }),
        [SERVER, GIF],
      );
      for (const p of [H, G])
        await p.ctx.route('https://static.klipy.com/**', r => r.fulfill({ contentType: 'image/png', body: gif.bytes }));
    },
  });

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
