// Jalon 3: pictures (image, sticker, custom emoji), profile photo, taking an account back (the GIFs: gifs.mjs).
import { check, shot, until } from '../lib.mjs';
import { chooseFile, png, say } from './helpers.mjs';

export async function pictures({ a, b }) {
  // a new file at each run (its blue a hair apart, 2048 shades): the same file is one stored copy, reused as it was
  // converted then — a green byte from 0x70 never meets the copies stored before the two sizes (« #2a6f… »)
  const hex = (from, span) => (from + Math.floor(Math.random() * span)).toString(16);
  const blue = `#2a${hex(0x70, 16)}${hex(0x80, 128)}`;
  await chooseFile(a.frame, 'paysage.png', await png(a.frame, 1400, 900, blue));
  await a.frame.getByRole('button', { name: /^Image/ }).click();
  check(
    await until(async () => (await a.frame.locator('.attach-bar img').count()) === 1),
    'image: waiting above the field, not sent yet',
  );
  await shot(a.page, '05a-image-preview');
  check((await b.frame.locator('.msg img.msg-image').count()) === 0, 'image: nothing sent before Enter');
  await say(a.frame, 'la vue depuis le refuge');
  const pic = b.frame.locator('.msg img.msg-image');
  check(await until(async () => (await pic.count()) === 1, 8000), 'image: sent by A with its text, shown to B');
  check(
    await until(
      async () =>
        (await b.frame
          .locator('.msg:has(img.msg-image) .msg-caption')
          .textContent()
          .catch(() => '')) === 'la vue depuis le refuge',
    ),
    'image: its text under it, in the same message',
  );
  check(
    await until(async () => (await a.frame.locator('.attach-bar').count()) === 0),
    'image: the preview gone once sent',
  );
  check(
    await until(
      async () => await pic.evaluate(i => i.complete && i.naturalWidth === 800 && i.src.includes('/media/')),
      8000,
    ),
    'image: served by our server (/media), shown at 800 px (its large version for the viewer)',
  );

  await chooseFile(a.frame, 'Bravo Léa.png', await png(a.frame, 400, 400, '#ef476f'));
  await a.frame.getByRole('button', { name: /^Sticker/ }).click();
  check(
    await until(async () => (await a.frame.locator('.attach-bar img').count()) === 1, 8000),
    'sticker: added to the room, waiting above the field',
  );
  await a.frame.locator('[data-name="text"]').press('Enter'); // alone, without a text
  check(
    await until(async () => (await b.frame.locator('.msg img.msg-sticker').count()) === 1, 8000),
    'sticker: sent alone, shown to B',
  );
  await b.frame.locator('[aria-label="Fichier, sticker, GIF, emoji"]').click();
  await b.frame.getByRole('menuitem', { name: 'Sticker' }).click();
  check(
    await until(async () => (await b.frame.locator('.sticker-grid .sticker-item').count()) === 1),
    "sticker: in the room's library, for B too",
  );
  await b.frame.locator('.chat-panel.stickers [aria-label="Fermer"]').click();

  await chooseFile(a.frame, 'Super Chat.png', await png(a.frame, 300, 300, '#06d6a0'));
  await a.frame.getByRole('button', { name: /^Emoji/ }).click();
  check(
    (await a.frame.locator('[name="emojiName"]').inputValue()) === 'super_chat',
    'emoji: its name suggested from the file (super_chat)',
  );
  await a.frame.getByRole('button', { name: 'Ajouter aux emoji' }).click();
  check(
    await until(
      async () =>
        (await b.frame.locator('.msg.sys', { hasText: "a ajouté l'emoji" }).locator('img.emoji-custom').count()) === 1,
      8000,
    ),
    'emoji: added for the room, said in the chat',
  );
  await b.frame.locator('[data-name="text"]').fill('trop bien :super_chat:');
  await b.frame.locator('[data-name="text"]').press('Enter');
  check(
    await until(
      async () => (await a.frame.locator('.msg', { hasText: 'trop bien' }).locator('img.emoji-custom').count()) === 1,
      8000,
    ),
    'emoji: :super_chat: shown as its picture',
  );

  await a.frame.locator('.bar .avatar').click();
  const [ph] = await Promise.all([
    a.page.waitForEvent('filechooser'),
    a.frame.getByRole('button', { name: 'Ajouter une photo' }).click(),
  ]);
  await ph.setFiles({ name: 'moi.png', mimeType: 'image/png', buffer: await png(a.frame, 640, 480, '#ffd166') });
  check(
    await until(
      async () => (await b.frame.locator('.person', { hasText: 'Léa' }).locator('.avatar.has-photo img').count()) === 1,
      8000,
    ),
    "photo: A's photo shown to B in the players",
  );
  check(
    await until(
      async () =>
        await a.frame
          .locator('.photo-wrap .avatar img')
          .evaluate(i => i.complete && i.naturalWidth === 256 && i.naturalHeight === 256),
      8000,
    ),
    'photo: a 256 px square',
  );
  await shot(a.page, '05-photo');
  // « Reprendre un compte »: wrong codes counted (3, then 5 min to wait); two here, then a right one counts from zero again
  await a.frame.getByRole('button', { name: 'Changer de code utilisateur' }).click();
  await a.frame.locator('.code-modal .choice', { hasText: 'Reprendre un compte existant' }).click();
  for (const left of ['2 essais', '1 essai']) {
    await a.frame.locator('[name="codeInput"]').fill('ZZZZ-ZZZZ-ZZZZ-ZZZZ');
    await a.frame.locator('.code-modal').getByRole('button', { name: 'Continuer' }).click();
    check(
      await until(async () =>
        (
          await a.frame
            .locator('.code-modal .alert')
            .textContent()
            .catch(() => '')
        ).includes(`Encore ${left} avant 5 min d'attente`),
      ),
      `account: an unknown code, « encore ${left} » before the 5 min wait`,
    );
  }
  await a.frame.locator('[name="codeInput"]').fill(b.code);
  await a.frame.locator('.code-modal').getByRole('button', { name: 'Continuer' }).click();
  check(
    await until(async () =>
      (
        await a.frame
          .locator('.code-modal')
          .textContent()
          .catch(() => '')
      ).includes('Tu reprends le compte'),
    ),
    'account: a right code (the counter back to zero)',
  );
  await a.page.keyboard.press('Escape');
  await a.frame.locator('.drawer-right [aria-label="Fermer"]').click();
  await shot(b.page, '06-pictures-dark');
}
