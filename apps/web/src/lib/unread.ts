// The chat's unread count (openspec add-unread-badge, « Messages comptés comme non lus »): the players' messages
// (not mine, not a system line nor a command's result) after the last one seen, written « 9+ » above 9. One rule for
// two places: the chat drawer (its button, or its Chat tab: EXT-001.1) and, later, the extension icon's badge (its
// service worker) — so no DOM, no React, no store: plain values in, plain values out.

/** The notifications setting (kept on the device): off, mentions only, or every player's message. */
export type NotifyMode = 'off' | 'mentions' | 'all';
export const NOTIFY_MODES: readonly NotifyMode[] = ['off', 'mentions', 'all'];

/** What the rule reads of a message (a `MessageView` fits). */
export interface CountedMessage {
  id: number;
  from: string | null; // null: the room's system line
  kind: string;
}

/** A message a player wrote (text, picture, sticker, GIF) — not mine, not the room's, not a vote, a poll or a credit. */
export const isPlayerMessage = (m: CountedMessage, me: string) =>
  m.from !== null && m.from !== me && (m.kind === 'text' || m.kind === 'media');

/** The last message's id (0: none): what « seen » remembers. */
export const lastMessageId = (messages: readonly CountedMessage[]) =>
  messages.reduce((top, m) => (m.id > top ? m.id : top), 0);

/** The players' messages after `since` (the last id seen). */
export const unreadCount = (messages: readonly CountedMessage[], me: string, since: number) =>
  messages.filter(m => m.id > since && isPlayerMessage(m, me)).length;

/** What the badge shows under the setting: the count with « all »; nothing with « off », nor with « mentions » until
 *  mentions exist (CHAT-001 adds them, and the blue badge). */
export const shownUnread = (count: number, mode: NotifyMode) => (mode === 'all' ? count : 0);

/** The badge's text: the number, « 9+ » above 9 ('' at 0: no badge). */
export const countText = (count: number) => (count > 9 ? '9+' : count > 0 ? String(count) : '');

/** How the count is read: « 1 nouveau message », « 12 nouveaux messages ». */
export const unreadLabel = (count: number) => (count > 1 ? `${count} nouveaux messages` : `${count} nouveau message`);

/** Whether the chat is seen (« Chat vu »): in the Chat activity (the chat is the page, it can't be put aside), or with
 *  the left drawer open on its Chat tab — not closed, nor open on another tab (Joueurs, Classement, Palmarès). */
export const chatSeen = (chatActivity: boolean, drawerOpen: boolean, tab: string) =>
  chatActivity || (drawerOpen && tab === 'chat');

/** Where the count shows, in one place only: the drawer's button while the drawer is closed; its Chat tab while it is
 *  open on another tab (the button would close it, away from the messages). */
export const unreadPlaces = (count: number, drawerOpen: boolean) =>
  drawerOpen ? { button: 0, tab: count } : { button: count, tab: 0 };
