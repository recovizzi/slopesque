// The Texte riche app (openspec: add-richtext-app; add-proposals-app, design decision 1): the document editor
// (editor/DocEditor) mounted with TEXT_PROFILE, its draft in the app's memory (one, on the device; cleared once sent),
// its action sending it into the room's chat as a document (`doc:post`), or saving a document sent being edited
// (`doc:edit`, its banner over the page). Loaded with its own chunk (Tiptap lives only there).
import { useRef, useState, type RefObject } from 'react';
import { request } from '../../../app/net';
import { useStore } from '../../../app/store';
import { EmptyState } from '../../../design';
import { useAppSlot } from '../../apps/api';
import { useAppRequest } from '../../apps/open';
import { DocEditor } from '../editor/DocEditor';
import { EditBanner } from '../editor/EditBanner';
import { TEXT_PROFILE } from '../editor/profile';
import type { DocEditorHandle } from '../editor/types';
import { APP, SAVED, SENT } from '../model';
import { leaveReader } from '../reader/store';
import { DRAFT, EDITING, type DocEditing } from './memory';
import { endDocEdit, takeDocEdit } from './open';
import { useRoomKey } from '../../../app/session';

/** Why a document sent from another room can't be saved here. */
const ELSEWHERE = 'Ce document est dans un autre salon.';

export function RichTextApp() {
  const room = useRoomKey();
  const [editing] = useAppSlot(EDITING);
  const editor = useRef<DocEditorHandle>(null);
  // an edit asked: the draft being written kept first (its keeping waits a moment after each change)
  useAppRequest(APP, r => {
    editor.current?.flush();
    takeDocEdit(r);
  });
  if (!room) return <EmptyState icon="richText">Rejoins un salon pour y envoyer un document.</EmptyState>;
  return (
    <TextEditor
      key={editing ? `edit:${editing.room}:${editing.id}` : 'draft'}
      room={room}
      editing={editing}
      editor={editor}
    />
  );
}

interface Props {
  room: string;
  editing: DocEditing | null;
  editor: RefObject<DocEditorHandle | null>;
}

function TextEditor({ room, editing, editor }: Props) {
  const [busy, setBusy] = useState(false);
  const elsewhere = !!editing && editing.room !== room;

  async function send() {
    const st = useStore.getState(),
      h = editor.current;
    if (!h) return;
    setBusy(true);
    const draft = h.final();
    const r = editing
      ? await request('doc:edit', { id: editing.id, doc: draft.doc })
      : await request('doc:post', { doc: draft.doc });
    setBusy(false);
    if (!r.ok) return st.fail(r.error);
    leaveReader();
    st.toast(editing ? SAVED : SENT, 'ok');
    if (editing) endDocEdit();
    else h.clear();
  }

  return (
    <DocEditor
      profile={TEXT_PROFILE}
      draft={DRAFT}
      handle={editor}
      action={{ editing: !!editing, block: elsewhere ? ELSEWHERE : null, busy, run: () => void send() }}
      banner={
        editing
          ? now => (
              <EditBanner
                words={TEXT_PROFILE.words}
                at={editing.at}
                until={editing.until}
                elsewhere={elsewhere}
                changed={JSON.stringify(now.draft.doc) !== JSON.stringify(editing.original)}
                reason={now.reason}
                busy={busy}
                onCancel={endDocEdit}
                onSave={() => void send()}
              />
            )
          : undefined
      }
    />
  );
}
