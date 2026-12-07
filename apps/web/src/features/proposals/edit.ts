// Editing a proposition published (openspec: add-proposals-app, « Modifier une proposition »), the Texte riche's rule:
// the server notes the opening (`proposal:edit-open`) and answers until when it accepts the save. The proposition's
// document is the editor's draft of its own (`edit-draft`), so the draft being written waits untouched in `draft` and
// is there again once the edit is over. Both live in the app's memory (per room).
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { emptyDraft } from '../richtext/model';
import { EDIT_DRAFT, EDITING, type Editing } from './memory';

/** « Modifier »: the opening noted, the proposition's document set in the editor's draft — unless this very edit is
 *  open already, then only its time is renewed and what was changed stays. Null (with the reason said) when refused. */
export async function openEdit(id: number): Promise<Editing | null> {
  const st = useStore.getState(),
    now = EDITING.get();
  const opened = await request('proposal:edit-open', { id });
  if (!opened.ok) return (st.fail(opened.error), null);
  if (now?.id === id) return { ...now, until: opened.value.until };
  const got = await request('proposal:get', { id });
  if (!got.ok) return (st.fail(got.error), null);
  EDIT_DRAFT.set({ doc: got.value.doc, pictures: got.value.pictures });
  return { id, at: got.value.at, until: opened.value.until, original: got.value.doc };
}

/** The edit is over (saved, cancelled): its draft dropped. */
export function endEdit() {
  EDIT_DRAFT.set(emptyDraft());
  EDITING.set(null);
}
