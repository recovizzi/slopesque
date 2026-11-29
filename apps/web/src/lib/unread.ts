// The chat's unread count (openspec add-unread-badge, « Messages comptés comme non lus »): the rule itself (which
// messages count, the setting, « 9+ », the label) is `@slopesque/shared`'s, shared with the server's count and the
// extension icon's badge; re-exported here for the panel. What only the panel decides stays here: the last id seen,
// when the chat counts as seen, and where the count shows. No DOM, no React, no store: plain values in, plain values out.
import { unreadBadge, type CountedMessage, type NotifyMode } from '@slopesque/shared';

export {
  NOTIFY_MODES,
  countText,
  unreadCount,
  unreadLabel,
  type CountedMessage,
  type NotifyMode,
} from '@slopesque/shared';

/** The last message's id (0: none): what « seen » remembers. */
export const lastMessageId = (messages: readonly CountedMessage[]) =>
  messages.reduce((top, m) => (m.id > top ? m.id : top), 0);

/** What the drawer's badge shows under the setting (red: mentions come with CHAT-001). */
export const shownUnread = (count: number, mode: NotifyMode) => unreadBadge(count, mode).count;

/** Whether the chat is seen (« Chat vu »): in the Chat activity (the chat is the page, it can't be put aside), or with
 *  the left drawer open on its Chat tab — not closed, nor open on another tab (Joueurs, Classement, Palmarès). */
export const chatSeen = (chatActivity: boolean, drawerOpen: boolean, tab: string) =>
  chatActivity || (drawerOpen && tab === 'chat');

/** Where the count shows, in one place only: the drawer's button while the drawer is closed; its Chat tab while it is
 *  open on another tab (the button would close it, away from the messages). */
export const unreadPlaces = (count: number, drawerOpen: boolean) =>
  drawerOpen ? { button: 0, tab: count } : { button: count, tab: 0 };
