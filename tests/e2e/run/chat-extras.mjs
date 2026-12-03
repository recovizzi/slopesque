// The chat's details (openspec: chat-activity): emoji codes and their completion, links, the reaction bar's « + » and
// the emoji window, a reaction clicked by another player, a reply let go, the « + » menu's Emoji, an empty sticker
// library, a file that is not a picture; the chat kept at its bottom when a line grows (a reaction).
import { check, shot, until } from '../lib.mjs';
import { bottomAfterReactions } from './chat-bottom.mjs';
import { times } from './chat-times.mjs';
import { atBottom, say } from './helpers.mjs';
import { fieldValue } from '../field.mjs';

const text = loc => loc.textContent().catch(() => '');

export async function chatExtras({ A, B, a, b }) {
  // the panel's frame delegates fullscreen (a YouTube player in the chat or the Navigateur's site may take it)
  check(
    await a.frame.evaluate(() => document.fullscreenEnabled),
    'panel: fullscreen allowed inside it (a player in the chat, the Navigateur)',
  );
  // ---- emoji codes: « :rir » completed by Entrée; on sending, a known code becomes its emoji, an unknown one stays
  const field = a.frame.locator('[data-name="text"]');
  await field.fill(':rir');
  check(
    await until(async () => (await text(a.frame.locator('.emoji-suggest li').first())).includes('😂')),
    'emoji codes: « :rir » proposes 😂 first',
  );
  await field.press('Enter');
  check(
    await until(async () => (await fieldValue(field)) === '😂'),
    'emoji codes: Entrée replaces « :rir » with 😂 itself (nothing sent)',
  );
  await field.fill('');
  await say(a.frame, 'ok :yes: :inconnu:');
  check(
    await until(async () => (await b.frame.locator('.msg', { hasText: /ok 👍\uFE0F? :inconnu:/ }).count()) === 1),
    'emoji codes: « ok :yes: :inconnu: » arrives as « ok 👍 :inconnu: »',
  );

  // ---- links: the punctuation after an address stays text; a file name or a name is not a link
  await say(a.frame, 'va sur example.com/page, vite');
  const link = b.frame.locator('.msg', { hasText: 'va sur' }).locator('a.msg-link');
  check(
    (await until(async () => (await link.count()) === 1)) &&
      (await link.getAttribute('href')) === 'https://example.com/page' &&
      (await link.textContent()) === 'example.com/page' &&
      /noopener/.test((await link.getAttribute('rel')) ?? '') &&
      (await link.getAttribute('target')) === '_blank',
    'links: « example.com/page, » — a link to https://example.com/page in a new tab, the comma left out',
  );
  await say(a.frame, "j'ai envoyé photo.png à M.Dupont");
  const plain = b.frame.locator('.msg', { hasText: 'photo.png' });
  check(
    (await until(async () => (await plain.count()) === 1)) && (await plain.locator('a').count()) === 0,
    'links: « photo.png » and « M.Dupont » are not links',
  );
  await times({ A, B, a, b });

  // ---- the reaction bar's « + »: the emoji window, a search, a pick; my recent reactions start with it
  const msg = a.frame.locator('.msg', { hasText: ':inconnu:' });
  await msg.locator('.msg-body').hover();
  await msg.getByRole('button', { name: 'Autre emoji' }).click();
  const pop = a.frame.locator('.emoji-pop:not([hidden])');
  check(await until(async () => (await pop.count()) === 1, 8000), 'reaction « + »: the emoji window opens');
  await pop.locator('input[type="search"]').fill('fusée');
  const rocket = pop.locator('button.emoji[aria-label^="🚀,"]').first();
  check(await until(async () => (await rocket.count()) === 1, 5000), 'emoji window: « fusée » finds 🚀');
  await rocket.click();
  const mine = b.frame.locator('.msg', { hasText: ':inconnu:' }).locator('.reaction', { hasText: '🚀' });
  check(
    await until(async () => (await mine.count()) === 1 && (await mine.locator('b').count()) === 0),
    'reaction « + »: 🚀 under the message for B, without a count (one reaction)',
  );
  check(await until(async () => (await pop.count()) === 0), 'reaction « + »: the window closes after the pick');
  await a.frame.locator('.msg', { hasText: 'va sur' }).locator('.msg-body').hover();
  check(
    await until(async () =>
      (
        await a.frame
          .locator('.msg', { hasText: 'va sur' })
          .locator('.react-bar [aria-label^="Réagir"]')
          .first()
          .getAttribute('aria-label')
      )?.includes('🚀'),
    ),
    'reaction « + »: 🚀 first of my recent reactions',
  );
  // B clicks A's reaction: 2, B's marked as his
  await mine.click();
  check(
    await until(
      async () => (await text(mine.locator('b'))) === '2' && (await mine.getAttribute('aria-pressed')) === 'true',
    ),
    "a reaction clicked by B: counted 2, B's own marked",
  );
  check(
    await until(
      async () =>
        (await text(
          a.frame.locator('.msg', { hasText: ':inconnu:' }).locator('.reaction', { hasText: '🚀' }).locator('b'),
        )) === '2',
    ),
    'a reaction clicked by B: A sees 2',
  );
  check(
    await until(() => atBottom(a.frame.locator('.msg', { hasText: ':inconnu:' }))),
    "a reaction on an older message: A's chat still at its bottom, its last line whole",
  );
  await shot(a.page, '02b-chat-reactions');
  await bottomAfterReactions({ A, B, a, b });

  // ---- a reply let go: Échap
  await field.hover(); // the bar of the message hovered before floats over the next one
  await a.frame.locator('.msg', { hasText: 'photo.png' }).locator('.msg-body').hover();
  await a.frame.locator('.msg', { hasText: 'photo.png' }).locator('.react-reply').click();
  check(
    await until(async () => (await text(a.frame.locator('.reply-bar'))).includes('photo.png')),
    'reply: the message quoted above the field',
  );
  await field.press('Escape');
  check(await until(async () => (await a.frame.locator('.reply-bar').count()) === 0), 'reply: Échap lets it go');

  // ---- « + » → Emoji: the window on the Émoticônes, a search, a click writes it at the caret, the window stays
  await field.fill('miaou ');
  await a.frame.locator('[aria-label="Fichier, sticker, GIF, emoji"]').click();
  await a.frame.getByRole('menuitem', { name: 'Emoji' }).click();
  check(await until(async () => (await pop.count()) === 1, 8000), '« + » → Emoji: the emoji window');
  check(
    await until(
      async () =>
        (await pop.locator('[role="tab"][aria-selected="true"]').first().getAttribute('aria-label')) === 'Émoticônes',
    ),
    'emoji window: opened on the Émoticônes',
  );
  await pop.locator('input[type="search"]').fill('chat');
  const cat = pop.locator('button.emoji[aria-label^="🐱,"]').first();
  check(await until(async () => (await cat.count()) === 1, 5000), 'emoji window: « chat » finds the cats');
  await cat.click();
  check(
    await until(async () => (await fieldValue(field)).startsWith('miaou 🐱')),
    'emoji window: the pick written in the message',
  );
  check((await pop.count()) === 1, 'emoji window: still open after a pick (several in a row)');
  await shot(a.page, '02c-emoji-window');
  await a.page.keyboard.press('Escape');
  check(await until(async () => (await pop.count()) === 0), 'emoji window: Échap closes it');
  await field.fill('');

  // ---- « + » → Sticker before any sticker: says how to add one
  await a.frame.locator('[aria-label="Fichier, sticker, GIF, emoji"]').click();
  await a.frame.getByRole('menuitem', { name: 'Sticker' }).click();
  check(
    await until(async () => (await text(a.frame.locator('.chat-panel.stickers'))).includes('Aucun sticker')),
    'stickers: none yet — said, with how to add one',
  );
  await a.frame.locator('.chat-panel.stickers [aria-label="Fermer"]').click();

  // ---- a file that is not a picture: an error in the preview, nothing to choose
  // (before it, the last message's right part is hovered then left: its hidden bar must not widen the list once the
  // upload panel narrows it with a vertical scrollbar)
  const last = a.frame.locator('.msg:not(.sys)').last().locator('.msg-body');
  const box = await last.boundingBox();
  await last.hover({ position: { x: Math.max(1, box.width - 4), y: 4 } });
  await field.hover();
  await a.frame.locator('[aria-label="Fichier, sticker, GIF, emoji"]').click();
  const [chooser] = await Promise.all([
    a.page.waitForEvent('filechooser'),
    a.frame.getByRole('menuitem', { name: 'Fichier' }).click(),
  ]);
  await chooser.setFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('pas une image') });
  check(
    await until(
      async () =>
        (await a.frame.locator('.chat-panel.upload .note, .chat-panel.upload [role="alert"]').count()) >= 1 &&
        (await a.frame.locator('.chat-panel.upload .upload-choice').count()) === 0,
    ),
    'a file that is not a picture: an error in the preview, no Sticker / Image / Emoji',
  );
  const list = a.frame.locator('.chat-box .chat');
  const probe = () =>
    list.evaluate(el => ({
      scrollW: el.scrollWidth,
      clientW: el.clientWidth,
      wide: [...el.querySelectorAll('*')]
        .filter(e => e.getBoundingClientRect().right > el.getBoundingClientRect().left + el.clientWidth)
        .slice(0, 4)
        .map(e => `${e.tagName}.${e.className}`),
    }));
  let r = await probe();
  await until(async () => (r = await probe()).scrollW <= r.clientW, 2000);
  check(
    r.scrollW <= r.clientW,
    `chat list: no horizontal scrollbar after a hover and the upload panel (${r.scrollW} <= ${r.clientW}; ${r.wide})`,
  );
  await a.frame.locator('.chat-panel.upload [aria-label="Annuler"]').click();
}
