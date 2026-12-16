// Writing a proposition (openspec: add-proposals-app, « Écrire une proposition », « Modifier une proposition »): the Texte
// riche's editor (DocEditor) mounted with the proposition profile, in the app's place — its head « ‹ Propositions » and
// « Nouvelle proposition » —, its draft kept on the device, one per room. « Publier » sends it (`proposal:post`); an edit
// opened (`editing`) has the banner « Modifier ta proposition · … », « Annuler » and « Enregistrer » (`proposal:edit`)
// and its own draft, the one being written waiting aside. Its bar on the glass, in the device's tone (the editors' one
// preference: app/glass.ts), its theme button there, as in Texte riche.
import { useRef, useState } from 'react';
import { useDeviceGlass } from '../../app/glass';
import { request } from '../../app/net';
import { Button, ConfirmDialog } from '../../design';
import { sameDoc, sendDoc, useRoomForEditor } from '../richtext';
import { DocEditor, LiveEditBanner, type DocEditorHandle } from '../richtext/editor';
import { endEdit } from './edit';
import { DRAFT, EDIT_DRAFT, type Editing } from './memory';
import { WORDS } from './model';
import { PROPOSAL_PROFILE } from './profile';

interface Props {
  editing: Editing | null;
  /** Back to the list (the draft kept, or the edit over). */
  onClose: () => void;
}

export function Write({ editing, onClose }: Props) {
  const editor = useRef<DocEditorHandle>(null);
  const [busy, setBusy] = useState(false);
  const editorRoom = useRoomForEditor();
  const tone = useDeviceGlass();
  const [asking, setAsking] = useState(false);
  const changed = () => !!editing && !(editor.current && sameDoc(editor.current.final().doc, editing.original));

  /** Back: leaving an edit with changes asks first. */
  function back() {
    if (changed()) return setAsking(true);
    leave();
  }
  /** The edit over or the draft left (kept): an edit's own draft emptied — the editor keeps what it holds as it goes. */
  function leave() {
    if (editing) {
      editor.current?.clear();
      endEdit();
    } else editor.current?.flush();
    onClose();
  }

  async function send() {
    const h = editor.current;
    if (!h) return;
    setBusy(true);
    const sent = await sendDoc(
      h,
      doc => (editing ? request('proposal:edit', { id: editing.id, doc }) : request('proposal:post', { doc })),
      editing ? WORDS.saved : WORDS.published,
    );
    setBusy(false);
    if (!sent) return;
    h.clear();
    if (editing) endEdit();
    onClose();
  }

  return (
    <div className="proposal-write">
      <div className="proposal-top">
        <Button variant="ghost" size="sm" icon="chevronLeft" onClick={back}>
          {WORDS.app}
        </Button>
        <strong className="proposal-top-title">{editing ? PROPOSAL_PROFILE.words.edit.title : WORDS.create}</strong>
      </div>
      <DocEditor
        key={editing ? `edit:${editing.id}` : 'draft'}
        profile={PROPOSAL_PROFILE}
        draft={editing ? EDIT_DRAFT : DRAFT}
        room={editorRoom}
        handle={editor}
        {...tone}
        action={{ editing: !!editing, block: null, busy, run: () => void send() }}
        banner={
          editing
            ? now => (
                <LiveEditBanner
                  words={PROPOSAL_PROFILE.words}
                  at={editing.at}
                  until={editing.until}
                  elsewhere={false}
                  changed={!sameDoc(now.draft.doc, editing.original)}
                  reason={now.reason}
                  busy={busy}
                  onCancel={leave}
                  onSave={() => void send()}
                />
              )
            : undefined
        }
      />
      {asking && (
        <ConfirmDialog
          title="Abandonner les changements ?"
          confirm="Abandonner"
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            leave();
          }}
        >
          {PROPOSAL_PROFILE.words.edit.keep}
        </ConfirmDialog>
      )}
    </div>
  );
}
