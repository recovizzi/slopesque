// Writing a proposition (openspec: add-proposals-app, « Écrire une proposition », « Modifier une proposition »): the Texte
// riche's editor (DocEditor) mounted with the proposition profile, in the app's place — its head « ‹ Propositions » and
// « Nouvelle proposition » —, its draft kept on the device, one per room. « Publier » sends it (`proposal:post`); an edit
// opened (`editing`) has the banner « Modifier ta proposition · … », « Annuler » and « Enregistrer » (`proposal:edit`)
// and its own draft, the one being written waiting aside.
import { useRef, useState } from 'react';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { Button, ConfirmDialog } from '../../design';
import { DocEditor } from '../richtext/editor/DocEditor';
import { EditBanner } from '../richtext/editor/EditBanner';
import type { DocEditorHandle } from '../richtext/editor/types';
import { leaveReader } from '../richtext/reader/store';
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
  const [asking, setAsking] = useState(false);
  const changed = () => !!editing && JSON.stringify(editor.current?.final().doc) !== JSON.stringify(editing.original);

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
    const st = useStore.getState(),
      h = editor.current;
    if (!h) return;
    setBusy(true);
    const draft = h.final();
    const r = editing
      ? await request('proposal:edit', { id: editing.id, doc: draft.doc })
      : await request('proposal:post', { doc: draft.doc });
    setBusy(false);
    if (!r.ok) return st.fail(r.error);
    leaveReader();
    st.toast(editing ? WORDS.saved : WORDS.published, 'ok');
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
        handle={editor}
        action={{ editing: !!editing, block: null, busy, run: () => void send() }}
        banner={
          editing
            ? now => (
                <EditBanner
                  words={PROPOSAL_PROFILE.words}
                  at={editing.at}
                  until={editing.until}
                  elsewhere={false}
                  changed={JSON.stringify(now.draft.doc) !== JSON.stringify(editing.original)}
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
