// What a document's edit does in the chat and in the Propositions alike (openspec: add-richtext-app, add-proposals-app).
import { DOC_EDIT_WINDOW, editCheck, mentionsOf, type EditableMessage } from '@slopesque/shared';
import { UserError } from '../../errors.js';

/** The edit of a document opened: within its edit window, noted now by `note` (the save is accepted a window from now);
 *  after it, an opening still running is given back as it is (`opened`: when it was noted); else refused with `late`. */
export async function editOpen(
  doc: EditableMessage,
  me: string,
  opened: Date | null,
  late: string,
  note: () => Promise<void>,
) {
  const now = Date.now(),
    openedAt = opened?.getTime() ?? null;
  if (editCheck(doc, me, now) === 'ok') {
    await note();
    return { until: now + DOC_EDIT_WINDOW };
  }
  if (openedAt !== null && now - openedAt < DOC_EDIT_WINDOW) return { until: openedAt + DOC_EDIT_WINDOW };
  throw new UserError(late);
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** A document saved as it was (the same document and mentions: nothing to write or send). */
export const sameDoc = (saved: { doc?: unknown }, kept: { doc?: unknown }) =>
  sameJson(saved.doc, kept.doc) && sameJson(mentionsOf(saved), mentionsOf(kept));
