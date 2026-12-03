// A GIF in the chat (openspec: chat-activity, GIF dans le chat): the window opens on « Récents » (the host sent one),
// a click puts it above the field, Entrée sends it; Léa loads it from the provider and stars it (her Favoris).
import { check, shot, until } from '../lib.mjs';

export async function chatGif({ h, g }) {
  await h.frame.locator('[aria-label="Fichier, sticker, GIF, emoji"]').click();
  await h.frame.getByRole('menuitem', { name: 'GIF' }).click();
  const pop = h.frame.locator('.gif-pop');
  check(
    await until(async () =>
      /Récents/.test((await pop.locator('[role="tab"][aria-selected="true"]').textContent()) ?? ''),
    ),
    'GIF window: opened on « Récents » (a GIF sent before)',
  );
  await pop.locator('.gif-item .gif-send').first().click();
  check(
    await until(async () => (await h.frame.locator('.attach-bar img').count()) === 1),
    'GIF: waiting above the field',
  );
  await h.frame.locator('[data-name="text"]').fill('un lapin');
  await h.frame.locator('[data-name="text"]').press('Enter');
  const box = g.frame.locator('.msg', { hasText: 'un lapin' }).locator('.msg-gif-box');
  check(
    await until(
      async () =>
        (await box.count()) === 1 &&
        (await box.locator('img.msg-gif').evaluate(i => i.complete && i.naturalWidth > 0)) &&
        (await box.locator('.gif-badge').count()) === 1,
      8000,
    ),
    'GIF: sent with its text, Léa loads it (its « GIF » badge)',
  );
  await box.hover();
  await box.locator('.msg-gif-fav').click();
  check(
    await until(async () => (await box.locator('.msg-gif-fav.on').count()) === 1),
    'GIF: Léa stars it from the chat',
  );
  await shot(g.page, '39-chat-gif');
  await g.frame.locator('[aria-label="Fichier, sticker, GIF, emoji"]').click();
  await g.frame.getByRole('menuitem', { name: 'GIF' }).click();
  await g.frame.locator('.gif-pop [role="tab"]', { hasText: 'Favoris' }).click();
  check(
    await until(async () => (await g.frame.locator('.gif-pop .gif-item[data-gif="e2e-gif"]').count()) === 1),
    'GIF: in her Favoris',
  );
  await g.page.keyboard.press('Escape');
}
