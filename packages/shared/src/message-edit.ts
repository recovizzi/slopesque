// Editing my message (openspec: add-message-edit): who may edit which message, and until when. One rule for both sides:
// the server applies it with its clock and the time it gave the message; the interface, with my clock corrected by the
// measured skew, only to show or hide the pencil. Pure (message-edit.test.ts).
import { MINUTE } from './constants.js';

/** A message can be edited for this long after it was sent (not after its last edit): 4 min 59 s yes, 5 min no. */
export const EDIT_WINDOW = 5 * MINUTE;

/** What the rule reads of a message: its author (null: the room), its kind, when it was sent (ms). */
export interface EditableMessage {
  from: string | null;
  kind: string;
  at: number;
}
/** Why a message can't be edited: not mine, not a player's text or picture (a vote, a poll, a picture removed…), too
 *  late. */
export type EditRefusal = 'not-mine' | 'kind' | 'late';

/** Whether `me` may edit `m` at `now`: 'ok', or why not. Editable: a player's text, or a picture, a sticker or a GIF
 *  with or without a text (its text changed, its picture taken off — never replaced); not the line a picture taken off
 *  leaves without a text (`removed`); by its author; less than EDIT_WINDOW after it was sent. */
export function editCheck(m: EditableMessage, me: string, now: number): 'ok' | EditRefusal {
  if (m.from === null || m.from !== me) return 'not-mine';
  if (m.kind !== 'text' && m.kind !== 'media') return 'kind';
  return now - m.at < EDIT_WINDOW ? 'ok' : 'late';
}
