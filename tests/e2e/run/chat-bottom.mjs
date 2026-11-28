// The chat kept at its bottom when its last line grows (openspec: chat-activity, Défilement et chargement du chat): a
// reaction added to the last message, seen at the usual width and in a second panel 360 px wide, in light (A) and
// dark (B). Each panel is at the bottom first, as a reader who follows.
import { check, shot, until } from '../lib.mjs';
import { atBottom, closeSmall, say, smallPanel, toBottom } from './helpers.mjs';

/** `who` double-clicks the message holding `text` (its quick reaction); each panel of `seen` at its bottom after. */
async function reactLast(who, seen, text, label) {
  const at = p => p.frame.locator('.msg', { hasText: text });
  for (const [p] of seen) await toBottom(at(p));
  await at(who).locator('.msg-body').dblclick();
  for (const [p, name] of seen) {
    check(
      await until(async () => (await at(p).locator('.reaction').count()) === 1, 8000),
      `${label}: the reaction under the last message, for ${name}`,
    );
    check(await until(() => atBottom(at(p))), `${label}: ${name}'s chat still at its bottom, the last line whole`);
  }
}

export async function bottomAfterReactions({ A, B, a, b }) {
  // A in a panel of 360 px (light), B at the usual width (dark): B reacts to A's last message
  let small = await smallPanel(A);
  await reactLast(
    b,
    [
      [small, 'A at 360 px'],
      [b, 'B'],
    ],
    'photo.png',
    'a reaction on the last message',
  );
  await shot(small.page, '02b1-bottom-reaction-360-light');
  await shot(b.page, '02b1-bottom-reaction-dark');
  await closeSmall(small, a);
  // then A at the usual width (light), B in a panel of 360 px (dark): a new last message, A reacts to it
  small = await smallPanel(B);
  await say(a.frame, 'on reste en bas ?');
  check(
    await until(async () => (await small.frame.locator('.msg', { hasText: 'on reste en bas' }).count()) === 1),
    'chat bottom: a new last message',
  );
  await reactLast(
    a,
    [
      [a, 'A'],
      [small, 'B at 360 px'],
    ],
    'on reste en bas',
    'a reaction on the new last message',
  );
  await shot(a.page, '02b2-bottom-reaction-light');
  await shot(small.page, '02b2-bottom-reaction-360-dark');
  await closeSmall(small, b);
}
