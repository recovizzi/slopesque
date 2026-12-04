// The Texte riche app (openspec: add-richtext-app): a page to write a long text with its styles, pictures and
// mentions, then send it into the room's chat as a document. Its layout fills the pane: the banner while a document
// sent is edited, the tools (a vertical bar, the user's choice B) left of the page — the title (optional) and the
// text, scrolling —, the footer. Its draft stays on the device (one; cleared once sent). Loaded with its own chunk
// (Tiptap lives only here).
import { EditorContent } from '@tiptap/react';
import { useState } from 'react';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { EmptyState, ScrollArea, TextInput } from '../../design';
import { SuggestionList } from '../chat/composer/Suggestions';
import { useAppMemory } from '../apps/api';
import { useAppRequest } from '../apps/open';
import { EditBanner } from './EditBanner';
import { Insert } from './editor/Insert';
import { LinkDialog } from './editor/LinkDialog';
import { Tools } from './editor/Tools';
import { useSuggest } from './editor/useSuggest';
import { Footer } from './Footer';
import { APP, blockReason, SAVED, SENT } from './model';
import { endDocEdit, takeDocEdit, type DocEditing } from './open';
import { leaveReader, openPreview } from './reader/store';
import { RICH_DOC_LIMITS, docChars } from '@slopesque/shared';
import { useDocEditor } from './useDocEditor';
import { useShort } from './useShort';

export function RichTextApp() {
  const room = useStore(s => s.room?.room.key);
  const [editing] = useAppMemory<DocEditing | null>(APP, 'editing', null);
  useAppRequest(APP, takeDocEdit); // after the editor's effects: its draft kept first (open.ts onFlush)
  if (!room) return <EmptyState icon="richText">Rejoins un salon pour y envoyer un document.</EmptyState>;
  return <DocEditor key={editing ? `edit:${editing.room}:${editing.id}` : 'draft'} room={room} editing={editing} />;
}

function DocEditor({ room, editing }: { room: string; editing: DocEditing | null }) {
  const suggest = useSuggest();
  const [linking, setLinking] = useState(false);
  const d = useDocEditor(suggest.bridge, () => setLinking(true));
  const online = useStore(s => s.conn === 'ok');
  const [busy, setBusy] = useState(false);
  const [short, side] = useShort(420);
  const elsewhere = !!editing && editing.room !== room;
  const reason = elsewhere
    ? 'Ce document est dans un autre salon.'
    : blockReason(d.draft, { uploading: d.uploading, online });
  const changed = !!editing && JSON.stringify(d.final().doc) !== JSON.stringify(editing.original);

  async function send() {
    const st = useStore.getState();
    setBusy(true);
    const draft = d.final();
    const r = editing
      ? await request('doc:edit', { id: editing.id, doc: draft.doc })
      : await request('doc:post', { doc: draft.doc });
    setBusy(false);
    if (!r.ok) return st.fail(r.error);
    leaveReader();
    st.toast(editing ? SAVED : SENT, 'ok');
    if (editing) endDocEdit();
    else d.clear();
  }
  const preview = () =>
    openPreview(d.final(), {
      label: editing ? 'Enregistrer' : 'Envoyer dans le chat',
      reason,
      run: () => void send(),
    });

  return (
    <div className="rt-app">
      {editing && (
        <EditBanner
          editing={editing}
          elsewhere={elsewhere}
          changed={changed}
          reason={reason}
          busy={busy}
          onCancel={endDocEdit}
          onSave={() => void send()}
        />
      )}
      <div className="rt-main" ref={side}>
        <Tools editor={d.editor} short={short} onLink={() => setLinking(true)} />
        <ScrollArea className="rt-scroll" viewClassName="rt-page">
          <TextInput
            className="rt-title-input"
            value={d.title}
            maxLength={RICH_DOC_LIMITS.title}
            placeholder="Titre (facultatif)"
            aria-label="Titre (facultatif)"
            onChange={e => d.setTitle(e.target.value)}
          />
          <EditorContent editor={d.editor} className="rt-editor-wrap" />
        </ScrollArea>
      </div>
      <Footer
        chars={docChars(d.draft.doc)}
        editing={!!editing}
        reason={reason}
        busy={busy}
        onClear={d.clear}
        onPreview={preview}
        onMain={() => void send()}
      />
      <SuggestionList list={suggest.list} onChoose={suggest.choose} />
      <Insert editor={d.editor} />
      {linking && <LinkDialog editor={d.editor} onClose={() => setLinking(false)} />}
    </div>
  );
}
