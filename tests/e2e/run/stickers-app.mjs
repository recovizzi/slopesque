// The Stickers et emoji app (openspec: add-stickers-app). A (Léa) opens it from the launcher: its two tabs and their
// limits; chooses two files — the review list: one an emoji (its name suggested, changed to `ouf`), one a sticker sent
// to the chat too —, adds them; back in the Salon, writes `trop :ouf: !`, then `:ouf:` and `😂😂` alone (larger). B
// (Hugo) opens the app from the emoji window's « Gérer », on its Emoji tab: the sheet of :ouf: (« Ajouté par Léa »),
// Insérer (the chat's field gets `:ouf: `, the drawer opened), Renommer to `pfiou`: the confirmation says Léa added
// it, not him; A's old message shows :pfiou:, the line « Hugo a renommé :ouf: en :pfiou: » keeps both names as text.
// The deletions: stickers-app-remove.mjs. Light and dark, 780 and 360 px. Run after browser() (no app open).
import { check, shot, until } from '../lib.mjs';
import { png, say, scheme } from './helpers.mjs';
import { removals } from './stickers-app-remove.mjs';

const rail = frame => frame.locator('.app-rail');
const pane = frame => frame.locator('.app-pane[data-app="stickers"]');
const count = async (frame, tab) =>
  Number(
    /(\d+)\/\d+/.exec(
      await pane(frame)
        .getByRole('tab', { name: new RegExp(`^${tab}`) })
        .textContent(),
    )?.[1] ?? -1,
  );
/** The shot in light then dark. */
async function both(p, name) {
  await shot(p.page, name);
  await scheme(p, 'dark');
  await shot(p.page, `${name}-dark`);
  await scheme(p, 'light');
}

export async function stickersApp({ B, a, b }) {
  const f = a.frame,
    lib = pane(f);
  await rail(f).getByRole('button', { name: 'Applications', exact: true }).click();
  await f.locator('.launcher').getByRole('button', { name: 'Stickers et emoji', exact: true }).click();
  await lib.locator('.lib').waitFor();
  const stickers0 = await count(f, 'Stickers'),
    emoji0 = await count(f, 'Emoji');
  check(
    stickers0 >= 1 &&
      emoji0 >= 1 &&
      /^Stickers \d+\/60$/.test(await lib.getByRole('tab', { name: /^Stickers/ }).textContent()) &&
      /^Emoji \d+\/100$/.test(await lib.getByRole('tab', { name: /^Emoji/ }).textContent()) &&
      (await lib.locator('.lib-grid .sticker-item').count()) === stickers0,
    'stickers app: two tabs with their counts and limits (Stickers n/60, Emoji n/100), the stickers’ grid',
  );
  await both(a, '46a-stickers-grid');

  // ---- two files chosen on the Emoji tab: the review list, each one an emoji at first
  await lib.getByRole('tab', { name: /^Emoji/ }).click();
  const files = [
    { name: 'Ouf Ouf !.png', mimeType: 'image/png', buffer: await png(f, 256, 256, '#ffd166') },
    { name: 'chat qui danse.png', mimeType: 'image/png', buffer: await png(f, 640, 440, '#06d6a0') },
  ];
  await lib.locator('[data-library-files]').setInputFiles(files);
  const cards = lib.locator('.lib-new');
  check(
    (await until(async () => (await cards.count()) === 2)) &&
      (await cards.nth(0).getByRole('textbox').inputValue()) === 'ouf_ouf' &&
      (await cards.nth(1).getByRole('button', { name: 'Emoji' }).getAttribute('aria-pressed')) === 'true',
    'stickers app: the review list, both as emoji (the tab open), `ouf_ouf` suggested from the file',
  );
  await cards.nth(0).getByRole('textbox').fill('ouf');
  await cards.nth(1).getByRole('button', { name: 'Sticker' }).click();
  await cards.nth(1).getByRole('checkbox', { name: 'Envoyer aussi dans le chat' }).check();
  check(
    (await cards.nth(1).textContent()).includes('Gardé en 320 × 220') &&
      (await lib.locator('.lib-foot').textContent()).includes('1 sticker, 1 emoji · pour tout le salon'),
    'stickers app: a sticker’s card, its size as kept (320 × 220), the summary « 1 sticker, 1 emoji »',
  );
  await both(a, '46b-stickers-review');
  const sent = b.frame.locator('.msg img.msg-sticker'),
    sent0 = await sent.count();
  await lib.getByRole('button', { name: 'Ajouter les 2' }).click();
  check(
    (await until(async () => (await cards.count()) === 0, 15000)) &&
      (await until(async () => (await count(f, 'Emoji')) === emoji0 + 1)) &&
      (await count(f, 'Stickers')) === stickers0 + 1 &&
      (await lib.locator('[data-emoji="ouf"]').count()) === 1,
    'stickers app: both added, :ouf: in the grid, the counts up by one',
  );
  check(
    await until(async () => (await sent.count()) === sent0 + 1, 8000),
    'stickers app: the sticker sent to the chat too, B sees it',
  );

  // ---- A back in the Salon: an emoji in a message; one or two emoji alone, larger
  await rail(f).getByRole('button', { name: 'Salon', exact: true }).click();
  await say(f, 'trop :ouf: !');
  await say(f, ':ouf:');
  await say(f, '😂😂');
  const big = b.frame.locator('.msg-big');
  check(
    (await until(async () => (await big.count()) >= 2, 8000)) &&
      (await big.last().textContent()) === '😂😂' &&
      (await big
        .nth((await big.count()) - 2)
        .locator('img.emoji-custom[alt=":ouf:"]')
        .count()) === 1 &&
      (await b.frame.locator('.msg', { hasText: 'trop' }).last().locator('.msg-big').count()) === 0,
    'big emoji: `:ouf:` alone and `😂😂` larger for B, `trop :ouf: !` as usual',
  );
  await shot(b.page, '46c-big-emoji');

  // ---- B: « Gérer » under the emoji window opens the app on its Emoji tab; the sheet of :ouf:
  const g = b.frame,
    libB = pane(g);
  await g.locator('[aria-label="Fichier, sticker, GIF, emoji"]').click();
  await g.getByRole('menuitem', { name: 'Emoji' }).click();
  const pop = g.locator('.emoji-pop:not([hidden])');
  await pop.waitFor({ timeout: 8000 });
  check(
    (await pop.locator('.emoji-manage').textContent()).includes('emoji du salon'),
    'emoji window: its « Gérer » line',
  );
  await shot(b.page, '46c2-emoji-window-manage');
  await pop.getByRole('button', { name: 'Gérer' }).click();
  check(
    (await until(async () => (await libB.locator('.lib').count()) === 1, 8000)) &&
      (await libB.getByRole('tab', { name: /^Emoji/ }).getAttribute('aria-selected')) === 'true',
    'emoji window: « Gérer » opens the app on its Emoji tab',
  );
  await libB.locator('[data-emoji="ouf"]').click();
  const sheet = libB.locator('[data-sheet="emoji"]');
  check(
    (await until(async () => (await sheet.count()) === 1)) &&
      (await sheet.locator('.lib-name').textContent()) === ':ouf:' &&
      (await sheet.textContent()).includes('Ajouté par Léa le'),
    'stickers app: the sheet of :ouf: in place of the grid, « Ajouté par Léa »',
  );
  await both(b, '46d-emoji-sheet');

  // Insérer: the chat's field gets `:ouf: `, the left drawer opened on the Chat
  await sheet.getByRole('button', { name: 'Insérer' }).click();
  const field = g.locator('.drawer-left [name="text"]');
  check(
    await until(async () => (await field.inputValue().catch(() => '')) === ':ouf: '),
    'stickers app: Insérer writes `:ouf: ` in the chat’s field, the drawer opened',
  );
  await field.fill('');

  // Renommer: not his emoji — the confirmation says so
  await sheet.getByRole('button', { name: 'Renommer', exact: true }).last().click();
  await sheet.getByRole('textbox').fill('pfiou');
  await sheet.getByRole('textbox').press('Enter');
  const dialog = g.getByRole('alertdialog');
  check(
    (await until(async () => (await dialog.count()) === 1)) &&
      (await dialog.textContent()).includes('Renommer :ouf: en :pfiou: ?') &&
      (await dialog.textContent()).includes('Cet emoji a été ajouté par Léa, pas par toi.') &&
      (await dialog.getByRole('button', { name: 'Renommer pour tout le salon' }).count()) === 1,
    'stickers app: renaming Léa’s emoji, Hugo is told she added it, « Renommer pour tout le salon »',
  );
  await both(b, '46e-rename-confirm');
  await dialog.getByRole('button', { name: 'Renommer pour tout le salon' }).click();
  const old = f.locator('.msg', { hasText: 'trop' }).last();
  const line = f.locator('.msg.sys', { hasText: 'Hugo a renommé' }).last();
  check(
    (await until(async () => (await old.locator('img.emoji-custom[alt=":pfiou:"]').count()) === 1, 8000)) &&
      (await sheet.locator('.lib-name').textContent()) === ':pfiou:' &&
      (await sheet.textContent()).includes('Modifié par toi le'),
    'rename: A’s old message shows :pfiou:, the sheet its new name and « Modifié par toi »',
  );
  check(
    (await until(async () => (await line.count()) === 1, 8000)) &&
      (await line.textContent()).includes('Hugo a renommé :ouf: en :pfiou:') &&
      (await line.locator('img').count()) === 0,
    'rename: « Hugo a renommé :ouf: en :pfiou: », both names as text',
  );
  await shot(a.page, '46f-renamed-chat');

  await removals({ B, a, b });
}
