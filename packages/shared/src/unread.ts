// The chat's unread badges (openspec add-unread-badge, « Messages comptés comme non lus », « Réglage des
// notifications »): the players' messages (not mine, not a system line nor a command's result) after the last one
// seen, those of them that mention me, and what a badge shows of them under the device's setting — its number (« 9+ »
// above 9), its tone (red, blue for a mention) and how it is read. One rule for three places: the panel's drawer (its
// button, or its Chat tab), the server's count for the extension icon's badge (POST /api/unread), and that badge in the
// service worker. The only import is mentions.ts, itself import-free: the service worker bundles the two alone
// (`@slopesque/shared/unread`), without the protocol's schemas.
import { mentionsMe, type MentioningMessage } from './mentions.js';

/** The notifications setting (kept on the device): off, mentions only, every message outside a game but only the
 *  mentions during one, or every player's message. In the order of the setting's list. */
export type NotifyMode = 'off' | 'mentions' | 'outside-games' | 'all';
export const NOTIFY_MODES: readonly NotifyMode[] = ['off', 'mentions', 'outside-games', 'all'];
export const DEFAULT_NOTIFY: NotifyMode = 'all';

/** The setting as kept on a device: an unknown or missing value (an older or newer panel's) is the default. */
export const notifyMode = (v: unknown): NotifyMode =>
  NOTIFY_MODES.includes(v as NotifyMode) ? (v as NotifyMode) : DEFAULT_NOTIFY;

/** What the rule reads of a message (a `MessageView` fits, and a row of the server's messages). */
export interface CountedMessage extends MentioningMessage {
  id: number;
  from: string | null; // null: the room's system line
  kind: string;
}

/** The kinds a player writes: text, a picture (image, sticker, GIF), a Texte riche document (add-richtext-app), the
 *  line of a published proposition (add-proposals-app: a message of its author, so its mentions notify), the card of a
 *  published book (add-book-app). Not a vote, a poll nor a social credit line, nor what a picture taken off by its
 *  author leaves without a text (`removed`, « Image retirée »: add-message-edit). */
export const COUNTED_KINDS = ['text', 'media', 'doc', 'proposal', 'book'] as const;

/** A message a player wrote (text, picture, sticker, GIF, document) — not mine, not the room's, not a vote, a poll or a credit. */
export const isPlayerMessage = (m: CountedMessage, me: string) =>
  m.from !== null && m.from !== me && (COUNTED_KINDS as readonly string[]).includes(m.kind);

/** The unread players' messages, and how many of them mention me. */
export interface UnreadTally {
  count: number;
  mentionCount: number;
}

/** The players' messages after `after` (the last id seen), and those of them that mention me (`me`: my account's id). */
export function unreadTally(messages: readonly CountedMessage[], me: string, after: number): UnreadTally {
  let count = 0,
    mentionCount = 0;
  for (const m of messages)
    if (m.id > after && isPlayerMessage(m, me)) {
      count++;
      if (mentionsMe(m, me)) mentionCount++;
    }
  return { count, mentionCount };
}

/** The server counts up to this many (« 9+ » needs no more), of each. */
export const UNREAD_CAP = 10;

/** A badge's colour: red (`danger`) for the players' messages, blue (`accent`) when one of them mentions me. */
export type UnreadTone = 'danger' | 'accent';

/** What a badge shows: its number (0: no badge), its tone, and how it is read. */
export interface UnreadBadge {
  count: number;
  tone: UnreadTone;
  label: string;
}

/** What a badge shows under the setting, `inGame` when the room's activity is not the Chat:
 *  - « off »: nothing;
 *  - « mentions »: the messages that mention me, blue; nothing without one;
 *  - « outside-games »: as « all » in the Chat activity, as « mentions » during a game (or any other activity);
 *  - « all »: every unread player's message, blue when one of them mentions me, red otherwise. */
export function unreadBadge({ count, mentionCount }: UnreadTally, mode: NotifyMode, inGame = false): UnreadBadge {
  if (mode === 'off') return { count: 0, tone: 'danger', label: '' };
  if (mode === 'mentions' || (mode === 'outside-games' && inGame))
    return { count: mentionCount, tone: 'accent', label: mentionLabel(mentionCount) };
  if (!mentionCount) return { count, tone: 'danger', label: unreadLabel(count) };
  const among = mentionCount > 1 ? `${mentionCount} mentions` : 'une mention';
  return { count, tone: 'accent', label: `${unreadLabel(count)}, dont ${among}` };
}

/** The badge's text: the number, « 9+ » above 9 ('' at 0: no badge). */
export const countText = (count: number) => (count > 9 ? '9+' : count > 0 ? String(count) : '');

/** How the count is read: « 1 nouveau message », « 12 nouveaux messages ». */
export const unreadLabel = (count: number) => (count > 1 ? `${count} nouveaux messages` : `${count} nouveau message`);

/** How a count of mentions is read: « 1 nouvelle mention », « 2 nouvelles mentions ». */
const mentionLabel = (count: number) => (count > 1 ? `${count} nouvelles mentions` : `${count} nouvelle mention`);
