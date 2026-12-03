// Editing a document sent (openspec: add-richtext-app, design decision 7): « Modifier » on its card, or the pencil of
// its message's bar, opens the app on it. The server notes the opening and answers until when it accepts the save; the
// app's draft is set aside (`aside`: it comes back after the save or the cancel) and the document goes in its place,
// as sent. Opened again while its edit is open: only its time is renewed, what was changed stays.
import type { MessageView } from '@slopesque/shared';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { appMemory } from '../apps/api';
import { useApps } from '../apps/store';
import type { RichDoc } from '@slopesque/shared';
import { APP, docDataOf, emptyDraft, type Draft } from './model';

/** The document being edited: its room and message, when it was sent, until when its save is accepted (ms, the
 *  server's clock). */
export interface DocEditing {
  room: string;
  id: number;
  at: number;
  until: number;
  /** The document as sent (« Annuler » asks first once it changed). */
  original: RichDoc;
}

/** The editor's draft not yet kept (its keeping waits a moment after each key): kept now. */
let flush: (() => void) | null = null;
export const onFlush = (f: (() => void) | null) => {
  flush = f;
};

export const draftMemory = () => appMemory<Draft>(APP, 'draft', emptyDraft());
export const asideMemory = () => appMemory<Draft | null>(APP, 'aside', null);
export const editingMemory = () => appMemory<DocEditing | null>(APP, 'editing', null);

export async function openDocEdit(m: MessageView) {
  const data = docDataOf(m),
    st = useStore.getState(),
    room = st.room?.room.key;
  if (!data || !room) return;
  const r = await request('doc:edit-open', { id: m.id });
  if (!r.ok) return st.fail(r.error);
  flush?.();
  const editing = editingMemory(),
    now = editing.get();
  if (!now) asideMemory().set(draftMemory().get());
  if (now?.room !== room || now.id !== m.id) draftMemory().set({ doc: data.doc, pictures: data.pictures });
  editing.set({ room, id: m.id, at: m.at, until: r.value.until, original: data.doc });
  useApps.getState().launch(APP);
}

/** The edit is over (saved, cancelled, its message gone): the draft set aside comes back. */
export function endDocEdit() {
  draftMemory().set(asideMemory().get() ?? emptyDraft());
  asideMemory().set(null);
  editingMemory().set(null);
}
