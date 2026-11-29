// A reply to my message counts as a mention (openspec add-mentions, decision 8; add-unread-badge, « Messages comptés
// comme non lus »): in a game, A's drawer closed with nothing unread, B writes → the button red « 1 »; B replies to A's
// message → blue « 2 »; the drawer open, A sees the reply marked as mentioning him. Run inside unread() (« Complètes »,
// B hosting a game), which passes its helpers; A's drawer is left closed.
import { check, shot, until } from '../lib.mjs';

export async function replyBadge({ a, b, sent, pillIs, openDrawer, closeDrawer }) {
  /** The drawer open on its Chat tab: everything seen. */
  const openChat = async () => {
    await openDrawer();
    await a.frame.locator('.drawer-left .tab', { hasText: 'Chat' }).click();
    return pillIs(a.frame, true, '');
  };
  check(await openChat(), 'reply badge: the drawer open on the Chat tab, nothing unread');
  await closeDrawer();
  await sent(b, 'Un message avant la réponse');
  check(await pillIs(a.frame, false, '1 red'), 'reply badge: B writes, the button red « 1 »');
  // B replies to A's message (written from A's second panel, earlier in unread())
  const mine = b.frame.locator('.msg:not(.sys):not(.is-reply)', { hasText: 'Moi, depuis un autre onglet' }).last();
  await mine.locator('.msg-body').hover();
  await mine.locator('.react-reply').click();
  check(
    await until(async () => (await b.frame.locator('.reply-bar .reply-quote').count()) === 1),
    'reply badge: B answers A’s message (the reply bar)',
  );
  check(await sent(b, 'Je te réponds'), 'reply badge: B sends his reply');
  check(await pillIs(a.frame, false, '2 blue'), 'reply badge: a reply to A’s message turns the button blue « 2 »');
  check(
    (await a.frame
      .locator('.bar')
      .getByRole('button', { name: 'Joueurs, 2 nouveaux messages, dont une mention' })
      .count()) === 1,
    'reply badge: read « Joueurs, 2 nouveaux messages, dont une mention »',
  );
  await shot(a.page, '10l-unread-reply-blue');
  await openChat();
  const reply = a.frame.locator('.msg.is-reply', { hasText: 'Je te réponds' }).last();
  check(
    await until(async () => (await reply.getAttribute('class'))?.includes('is-mention')),
    'reply badge: A sees B’s reply marked as mentioning him',
  );
  await shot(a.page, '10l-unread-reply-marked');
  await closeDrawer();
}
