// The chat's unread count (openspec add-unread-badge, « Messages comptés comme non lus »): the players' messages (not
// mine, not a system line nor a command's result) after the last one seen, written « 9+ » above 9. One rule for three
// places: the panel's drawer (its button, or its Chat tab), the server's count for the extension icon's badge (POST
// /api/unread), and that badge in the service worker. No import: the service worker bundles this file alone
// (`@slopesque/shared/unread`), without the protocol's schemas.

/** The notifications setting (kept on the device): off, mentions only, or every player's message. */
export type NotifyMode = 'off' | 'mentions' | 'all';
export const NOTIFY_MODES: readonly NotifyMode[] = ['off', 'mentions', 'all'];

/** What the rule reads of a message (a `MessageView` fits, and a row of the server's messages). */
export interface CountedMessage {
  id: number;
  from: string | null; // null: the room's system line
  kind: string;
}

/** The kinds a player writes: text, and a picture (image, sticker, GIF). Not a vote, a poll nor a social credit line. */
export const COUNTED_KINDS = ['text', 'media'] as const;

/** A message a player wrote (text, picture, sticker, GIF) — not mine, not the room's, not a vote, a poll or a credit. */
export const isPlayerMessage = (m: CountedMessage, me: string) =>
  m.from !== null && m.from !== me && (COUNTED_KINDS as readonly string[]).includes(m.kind);

/** The players' messages after `since` (the last id seen). */
export const unreadCount = (messages: readonly CountedMessage[], me: string, since: number) =>
  messages.filter(m => m.id > since && isPlayerMessage(m, me)).length;

/** The server counts up to this many (« 9+ » needs no more). */
export const UNREAD_CAP = 10;

/** A badge's colour: red (`danger`) for the players' messages, blue (`accent`) when one of them mentions me. */
export type UnreadTone = 'danger' | 'accent';

/** What a badge shows under the setting: the count and its tone. « off »: nothing. « mentions »: only when I am
 *  mentioned. « all »: the count, blue when I am mentioned. `mention` is never true until mentions exist (CHAT-001,
 *  task 2.2 of add-unread-badge, which settles what « mentions » counts): today « mentions » shows nothing. */
export function unreadBadge(count: number, mode: NotifyMode, mention = false): { count: number; tone: UnreadTone } {
  const tone: UnreadTone = mention ? 'accent' : 'danger';
  if (mode === 'off' || (mode === 'mentions' && !mention)) return { count: 0, tone };
  return { count, tone };
}

/** The badge's text: the number, « 9+ » above 9 ('' at 0: no badge). */
export const countText = (count: number) => (count > 9 ? '9+' : count > 0 ? String(count) : '');

/** How the count is read: « 1 nouveau message », « 12 nouveaux messages ». */
export const unreadLabel = (count: number) => (count > 1 ? `${count} nouveaux messages` : `${count} nouveau message`);
