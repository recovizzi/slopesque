// The pictures' details (openspec: chat-activity, media-storage): a sticker of the library sent again then removed, the
// room's emoji in « Personnalisé » and as a reaction, a picture dropped on the chat, a profile photo removed then
// added again. Run after pictures() (a sticker, :super_chat: and A's photo exist).
import { check, until } from '../lib.mjs';
import { png } from './helpers.mjs';

const plus = frame => frame.locator('[aria-label="Fichier, sticker, GIF, emoji"]');

export async function picturesExtras({ a, b }) {
  // ---- a sticker of the room's library: chosen, it waits above the field, Entrée sends it again
  const stickers = () => a.frame.locator('.msg img.msg-sticker').count();
  const before = await stickers();
  await plus(b.frame).click();
  await b.frame.getByRole('menuitem', { name: 'Sticker' }).click();
  await b.frame.locator('.sticker-grid .sticker-item').first().click();
  check(
    await until(async () => (await b.frame.locator('.attach-bar img').count()) === 1),
    'sticker of the library: waiting above the field',
  );
  await b.frame.locator('[name="text"]').press('Enter');
  check(
    await until(async () => (await stickers()) === before + 1, 8000),
    'sticker of the library: sent again, A sees it',
  );

  // ---- the room's emoji: « Personnalisé » the last tab, after the Drapeaux; picked as a reaction
  const msg = a.frame.locator('.msg', { hasText: 'trop bien' });
  await a.frame.locator('[name="text"]').hover();
  await msg.locator('.msg-body').hover();
  await msg.getByRole('button', { name: 'Autre emoji' }).click();
  const pop = a.frame.locator('.emoji-pop:not([hidden])');
  await pop.waitFor({ timeout: 8000 });
  const tabs = pop.locator('[role="tab"]');
  check(
    await until(
      async () =>
        (await tabs.last().getAttribute('aria-label')) === 'Personnalisé' &&
        (await tabs.nth((await tabs.count()) - 2).getAttribute('aria-label')) === 'Drapeaux',
    ),
    'emoji window: « Personnalisé » the last tab, after the Drapeaux',
  );
  await tabs.last().click();
  const custom = pop.locator('button.emoji[id="emo-super_chat"], button.emoji[aria-label^="super_chat"]').first();
  check(await until(async () => (await custom.count()) === 1), 'emoji window: :super_chat: in « Personnalisé »');
  await custom.click();
  check(
    await until(
      async () =>
        (await b.frame.locator('.msg', { hasText: 'trop bien' }).locator('.reaction img.emoji-custom').count()) === 1,
    ),
    'a custom emoji as a reaction: its picture under the message, for B',
  );

  // ---- a sticker removed from the library: gone from the list, the messages kept
  await plus(b.frame).click();
  await b.frame.getByRole('menuitem', { name: 'Sticker' }).click();
  await b.frame.locator('.sticker-grid li').first().hover();
  await b.frame.locator('.sticker-grid [aria-label="Retirer"]').first().click();
  check(
    (await until(async () => (await b.frame.locator('.sticker-grid .sticker-item').count()) === 0)) &&
      (await until(async () =>
        (await b.frame.locator('.chat-panel.stickers').textContent()).includes('Aucun sticker'),
      )),
    'sticker removed from the library: gone for B',
  );
  check((await stickers()) === before + 1, 'sticker removed: the messages that sent it keep it');
  await b.frame.locator('.chat-panel.stickers [aria-label="Fermer"]').click();

  // ---- a picture dropped on the chat: the drop zone said while dragging, then its preview and the choice
  const data = (await png(a.frame, 320, 200, '#118ab2')).toString('base64');
  const dt = await a.frame.evaluateHandle(b64 => {
    const t = new DataTransfer();
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    t.items.add(new File([bytes], 'glissee.png', { type: 'image/png' }));
    return t;
  }, data);
  const zone = a.frame.locator('[data-dropzone]').first();
  await zone.dispatchEvent('dragover', { dataTransfer: dt });
  check(
    await until(async () => await zone.evaluate(e => e.classList.contains('is-drop'))),
    'a file dragged over the chat: the chat shows where to drop it',
  );
  await zone.dispatchEvent('drop', { dataTransfer: dt });
  check(
    await until(
      async () =>
        (await a.frame.locator('.chat-panel.upload .upload-choice').count()) === 1 &&
        (await a.frame.locator('.chat-panel.upload').textContent()).includes('glissee.png'),
    ),
    'a picture dropped on the chat: its preview, Sticker / Image / Emoji',
  );
  await a.frame.getByRole('button', { name: /^Image/ }).click();
  await a.frame.locator('[name="text"]').fill('glissée');
  await a.frame.locator('[name="text"]').press('Enter');
  check(
    await until(
      async () =>
        (await b.frame.locator('.msg', { hasText: 'glissée' }).locator('img.msg-image').count()) === 1 &&
        (await b.frame
          .locator('.msg', { hasText: 'glissée' })
          .locator('img.msg-image')
          .evaluate(i => i.complete && i.naturalWidth === 320)),
      8000,
    ),
    'a picture dropped on the chat: sent, B sees it',
  );

  // ---- the profile photo removed (the letter back), then added again
  const photo = () => b.frame.locator('.person', { hasText: 'Léa' }).locator('.avatar.has-photo img').count();
  await a.frame.locator('.bar .avatar').click();
  await a.frame.getByRole('button', { name: 'Retirer la photo' }).click();
  check(await until(async () => (await photo()) === 0, 8000), 'photo removed: B sees the letter again');
  const [ph] = await Promise.all([
    a.page.waitForEvent('filechooser'),
    a.frame.getByRole('button', { name: 'Ajouter une photo' }).click(),
  ]);
  await ph.setFiles({ name: 'moi.png', mimeType: 'image/png', buffer: await png(a.frame, 640, 480, '#ffd166') });
  check(await until(async () => (await photo()) === 1, 8000), 'photo added again: B sees it');
  await a.frame.locator('.drawer-right [aria-label="Fermer"]').click();
}
