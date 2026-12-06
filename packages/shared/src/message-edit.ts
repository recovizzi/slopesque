// Editing my message (openspec: add-message-edit): who may edit which message, and until when. One rule for both sides:
// the server applies it with its clock and the time it gave the message; the interface, with my clock corrected by the
// measured skew, only to show or hide the pencil. A Texte riche document (openspec: add-richtext-app, design decision
// 7) has 15 minutes, and once its author opened the edit (the server notes when), 15 minutes from then to save it.
// Pure (message-edit.test.ts).
import { MINUTE } from './constants.js';
import type { MessageKind } from './protocol/chat.js';

/** A message can be edited for this long after it was sent (not after its last edit): 4 min 59 s yes, 5 min no. */
export const EDIT_WINDOW = 5 * MINUTE;
/** A document: « Modifier » for this long after it was sent; once opened, its save for this long after the opening. */
export const DOC_EDIT_WINDOW = 15 * MINUTE;
/** The longest a message can still change after it was sent (a document opened at its 15th minute): a device's join
 *  refreshes the messages of that span (ChatService.since). */
export const LONGEST_EDIT = 2 * DOC_EDIT_WINDOW;

/** What the rule reads of a message: its author (null: the room), its kind, when it was sent (ms). */
export interface EditableMessage {
  from: string | null;
  kind: MessageKind;
  at: number;
}
/** Why a message can't be edited: not mine, not a player's text, picture or document (a vote, a poll, a picture
 *  removed…), too late. */
export type EditRefusal = 'not-mine' | 'kind' | 'late';

/** How long after it was sent a message of this kind can be edited. */
export const editWindow = (kind: MessageKind) => (kind === 'doc' ? DOC_EDIT_WINDOW : EDIT_WINDOW);

/** Whether `me` may edit `m` at `now`: 'ok', or why not. Editable: a player's text, or a picture, a sticker or a GIF
 *  with or without a text (its text changed, its picture taken off — never replaced), or a document (in its app); not
 *  the line a picture taken off leaves without a text (`removed`); by its author; less than its window (editWindow)
 *  after it was sent. */
export function editCheck(m: EditableMessage, me: string, now: number): 'ok' | EditRefusal {
  if (m.from === null || m.from !== me) return 'not-mine';
  if (m.kind !== 'text' && m.kind !== 'media' && m.kind !== 'doc') return 'kind';
  return now - m.at < editWindow(m.kind) ? 'ok' : 'late';
}

/** Whether `me` may save his document `m` at `now`: as editCheck, or within DOC_EDIT_WINDOW after he opened its edit
 *  (`opened`, ms; null: never). */
export function docSaveCheck(m: EditableMessage, me: string, now: number, opened: number | null): 'ok' | EditRefusal {
  const check = editCheck(m, me, now);
  if (check !== 'late' || m.kind !== 'doc') return check;
  return opened !== null && now - opened < DOC_EDIT_WINDOW ? 'ok' : 'late';
}
