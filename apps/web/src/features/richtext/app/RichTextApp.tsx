// The Texte riche app (openspec: add-richtext-app; add-proposals-app, design decision 1): the document editor
// (editor/DocEditor) mounted with TEXT_PROFILE, its draft in the app's memory (one, on the device; cleared once sent),
// its action sending it into the room's chat as a document (`doc:post`), or saving a document sent being edited
// (`doc:edit`, its banner over the page). Its bar on the glass, in the device's tone (the editors' one preference:
// app/glass.ts), its theme button there. Loaded with its own chunk (Tiptap lives only there).
import { useRef, useState, type RefObject } from 'react';
import { request } from '../../../app/net';
import { EmptyState } from '../../../design';
import { useAppSlot } from '../../apps/api';
import { useAppRequest } from '../../apps/open';
import { DocEditor } from '../editor/DocEditor';
import { LiveEditBanner } from '../LiveEditBanner';
import { useRoomForEditor } from '../room-source';
import { TEXT_PROFILE } from '../editor/profile';
import type { DocEditorHandle } from '../editor/types';
import { APP, sameDoc, SAVED, SENT } from '../model';
import { sendDoc } from '../send';
import { DRAFT, EDITING, type DocEditing } from './memory';
import { endDocEdit, takeDocEdit } from './open';
import { useRoomKey } from '../../../app/session';
import { useDeviceGlass } from '../../../app/glass';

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
  const editorRoom = useRoomForEditor();
  const tone = useDeviceGlass();
  const elsewhere = !!editing && editing.room !== room;

  async function send() {
    const h = editor.current;
    if (!h) return;
    setBusy(true);
    const sent = await sendDoc(
      h,
      doc => (editing ? request('doc:edit', { id: editing.id, doc }) : request('doc:post', { doc })),
      editing ? SAVED : SENT,
    );
    setBusy(false);
    if (!sent) return;
    if (editing) endDocEdit();
    else h.clear();
  }

  return (
    <DocEditor
      profile={TEXT_PROFILE}
      draft={DRAFT}
      room={editorRoom}
      handle={editor}
      {...tone}
      action={{ editing: !!editing, block: elsewhere ? ELSEWHERE : null, busy, run: () => void send() }}
      banner={
        editing
          ? now => (
              <LiveEditBanner
                words={TEXT_PROFILE.words}
                at={editing.at}
                until={editing.until}
                elsewhere={elsewhere}
                changed={!sameDoc(now.draft.doc, editing.original)}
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
