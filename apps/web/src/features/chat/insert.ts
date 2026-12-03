// A text written into the chat's field from elsewhere (openspec: add-stickers-app: « Insérer » writes `:name: ` at its
// caret): the field, mounted, takes it at once, else when it mounts; the shell opens the chat's drawer on its Chat tab
// meanwhile (when the chat is not the stage). A reply asked from elsewhere (add-richtext-app: « Répondre » in a
// document's reader) goes the same way: the chat shown, the reply waiting in its field.
import type { MessageView } from '@slopesque/shared';

const fields = new Set<(text: string) => void>(),
  shells = new Set<() => void>(),
  replies = new Set<(m: MessageView) => void>();
let pendingReply: MessageView | null = null;
let pending = '';

/** The chat's field takes the texts asked from elsewhere (one asked before it mounted, at once). */
export function onChatInsert(take: (text: string) => void) {
  fields.add(take);
  const waiting = pending;
  pending = '';
  if (waiting) take(waiting);
  return () => void fields.delete(take);
}

/** The shell shows the chat when a text is inserted. */
export function onChatShow(show: () => void) {
  shells.add(show);
  return () => void shells.delete(show);
}

/** `text` written at the caret of the chat's field, the chat shown. Called from a click. */
export function insertInChat(text: string) {
  shells.forEach(show => show());
  if (fields.size) fields.forEach(take => take(text));
  else pending += text;
}

/** The chat answers the replies asked from elsewhere (one asked before it mounted, at once). */
export function onChatReply(take: (m: MessageView) => void) {
  replies.add(take);
  const waiting = pendingReply;
  pendingReply = null;
  if (waiting) take(waiting);
  return () => void replies.delete(take);
}

/** A reply to `m` waiting in the chat's field, the chat shown. Called from a click. */
export function replyInChat(m: MessageView) {
  shells.forEach(show => show());
  if (replies.size) replies.forEach(take => take(m));
  else pendingReply = m;
}
