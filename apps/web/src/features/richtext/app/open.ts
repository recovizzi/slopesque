// Editing a document sent (openspec: add-richtext-app, design decision 7): « Modifier » on its card, or the pencil of
// its message's bar, opens the app on it. The server notes the opening and answers until when it accepts the save;
// then the edit is a request of the apps' API (features/apps/open.ts) the app takes (takeDocEdit): its draft set aside
// (`aside`: it comes back after the save or the cancel) and the document in its place, as sent. Opened again while
// its edit is open: only its time is renewed, what was changed stays.
import type { MessageView } from '@slopesque/shared';
import { request } from '../../../app/net';
import { useStore } from '../../../app/store';
import { openApp } from '../../apps/open';
import { docDataOf } from '../../../lib/message-data';
import { APP, emptyDraft, type Draft } from '../model';
import { ASIDE, type DocEditing, DRAFT, EDITING } from './memory';

/** A document to edit: its edit (from the server's answer) and the document as sent. */
export interface DocEditRequest {
  editing: DocEditing;
  draft: Draft;
}
declare module '../../apps/open' {
  interface AppRequests {
    text: DocEditRequest;
  }
}

export async function openDocEdit(m: MessageView) {
  const data = docDataOf(m),
    st = useStore.getState(),
    room = st.room?.room.key;
  if (!data || !room) return;
  const r = await request('doc:start-edit', { id: m.id });
  if (!r.ok) return st.fail(r.error);
  openApp(APP, {
    editing: { room, id: m.id, at: m.at, until: r.value.until, original: data.doc },
    draft: { doc: data.doc, pictures: data.pictures },
  });
}

/** The app takes an edit asked (its draft being written kept first: RichTextApp): the draft set aside (unless an edit
 *  is open already), the document in its place (unless it is the one open: what was changed stays), its edit noted. */
export function takeDocEdit(r: DocEditRequest) {
  const now = EDITING.get();
  if (!now) ASIDE.set(DRAFT.get());
  if (now?.room !== r.editing.room || now.id !== r.editing.id) DRAFT.set(r.draft);
  EDITING.set(r.editing);
}

/** The edit is over (saved, cancelled, its message gone): the draft set aside comes back. */
export function endDocEdit() {
  DRAFT.set(ASIDE.get() ?? emptyDraft());
  ASIDE.set(null);
  EDITING.set(null);
}
