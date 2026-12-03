// A text written into the chat's field from elsewhere (openspec: add-stickers-app: « Insérer » writes `:name: ` at its
// caret): the field, mounted, takes it at once, else when it mounts; the shell opens the chat's drawer on its Chat tab
// meanwhile (when the chat is not the stage).
const fields = new Set<(text: string) => void>(),
  shells = new Set<() => void>();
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
