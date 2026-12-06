// Editing a proposition published (openspec: add-proposals-app, « Modifier une proposition »), the Texte riche's rule:
// the server notes the opening (`proposal:edit-open`) and answers until when it accepts the save. The proposition's
// document is the editor's draft of its own (`edit-draft`), so the draft being written waits untouched in `draft` and
// is there again once the edit is over. Both live in the app's memory (per room).
import type { RichDoc } from '@slopesque/shared';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { appMemory } from '../apps/api';
import { emptyDraft, type Draft } from '../richtext/model';
import { APP } from './model';

/** The edit open: which proposition, when it was published, until when its save is accepted (ms, the server's clock),
 *  and its document as published (« Annuler » asks first once something changed). */
export interface Editing {
  id: number;
  at: number;
  until: number;
  original: RichDoc;
}

export const draftMemory = () => appMemory<Draft>(APP, 'draft', emptyDraft());
export const editDraftMemory = () => appMemory<Draft>(APP, 'edit-draft', emptyDraft());
export const editingMemory = () => appMemory<Editing | null>(APP, 'editing', null);

/** « Modifier »: the opening noted, the proposition's document set in the editor's draft — unless this very edit is
 *  open already, then only its time is renewed and what was changed stays. Null (with the reason said) when refused. */
export async function openEdit(id: number): Promise<Editing | null> {
  const st = useStore.getState(),
    now = editingMemory().get();
  const opened = await request('proposal:edit-open', { id });
  if (!opened.ok) return (st.fail(opened.error), null);
  if (now?.id === id) return { ...now, until: opened.value.until };
  const got = await request('proposal:get', { id });
  if (!got.ok) return (st.fail(got.error), null);
  editDraftMemory().set({ doc: got.value.doc, pictures: got.value.pictures });
  return { id, at: got.value.at, until: opened.value.until, original: got.value.doc };
}

/** The edit is over (saved, cancelled): its draft dropped. */
export function endEdit() {
  editDraftMemory().set(emptyDraft());
  editingMemory().set(null);
}
