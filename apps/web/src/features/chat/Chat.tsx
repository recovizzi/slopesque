// The chat (openspec: chat-activity, data-retention): its lines (messages/), the panels and the field at its bottom
// (composer/), a file dropped on it (a DropZone: any file, the upload panel says when it is not a picture), the
// windows its commands open. In the left drawer, or filling the stage in the Chat activity. A note under it answers a
// command or says what failed in the chat (to me only), 8 s; what fails elsewhere is a Toast (app/store.ts). Answering
// a message and editing mine (openspec: add-message-edit) exclude each other; a file dropped (or pasted: Composer)
// while editing is refused (a note): an edit adds emoji only, a picture goes in a new message.
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import type { MessageView } from '@slopesque/shared';
import { useStore } from '../../app/store';
import { DropZone, Note, type RichInputHandle } from '../../design';
import { loadCodes, type CustomEmoji } from '../../lib/emoji';
import { ChatModals } from './ChatModals';
import { Composer } from './composer/Composer';
import { ChatPanels } from './composer/Panels';
import { EDITING_PICTURE_NOTE, useAttachments } from './composer/useAttachments';
import type { ChatModal, Editing } from './composer/useSend';
import { setPickerCustom } from '../pickers/emoji/picker';
import { MessageList } from './messages/MessageList';
import { onChatReply } from './insert';
import { openDocEdit } from '../richtext/app/open';

export { People } from './People';

const NOTE_MS = 8000;
const anyFile = () => true;

/** `stage`: the chat fills the stage (its field is then where the Toasts stand above); else it is in the drawer. */
export function Chat({ stage = false }: { stage?: boolean }) {
  const emoji = useStore(s => s.room!.emoji),
    roomKey = useStore(s => s.room!.room.key),
    note = useStore(s => s.note),
    setNote = useStore(s => s.setNote);
  const custom: CustomEmoji[] = useMemo(() => emoji.map(e => ({ name: e.name, url: e.url, by: e.by ?? '' })), [emoji]);
  const inputRef = useRef<RichInputHandle>(null);
  const files = useAttachments(inputRef, custom);
  const [replyTo, setReplyTo] = useState<MessageView | null>(null);
  const [edit, setEdit] = useState<Editing | null>(null);
  const [modal, setModal] = useState<ChatModal>(null);
  /** My message edited (its pencil, or ↑ in the empty field): no longer a reply. */
  const startEdit = (m: MessageView) => {
    setReplyTo(null);
    setEdit({ id: m.id, text: m.text });
    // the field holds the text once drawn: focused, the caret at its end
    requestAnimationFrame(() => {
      const input = inputRef.current;
      input?.focus();
      input?.setSelectionRange(m.text.length, m.text.length);
    });
  };

  useEffect(() => {
    void loadCodes();
  }, []);
  // a reply asked from elsewhere (a document's reader: add-richtext-app): it waits in the field
  const replyFrom = useEffectEvent((m: MessageView) => {
    setEdit(null);
    setReplyTo(m);
    requestAnimationFrame(() => inputRef.current?.focus());
  });
  useEffect(() => onChatReply(m => replyFrom(m)), []);
  useEffect(() => setPickerCustom(custom), [custom]);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(''), NOTE_MS);
    return () => clearTimeout(t);
  }, [note, setNote]);

  return (
    <DropZone
      className="chat-box"
      label="Dépose ton image"
      icon="file"
      accept={anyFile}
      onFile={f => {
        // never added to (nor replacing) the picture of the message being edited: the edit goes on, untouched
        if (edit) setNote(EDITING_PICTURE_NOTE);
        else void files.choose(f);
      }}
    >
      <MessageList
        custom={custom}
        onReply={m => {
          setEdit(null);
          setReplyTo(m);
          inputRef.current?.focus();
        }}
        onEdit={m => (m.kind === 'doc' ? void openDocEdit(m) : startEdit(m))}
      />
      <ChatPanels files={files} floor={stage} />
      {note && (
        // the note is the top of the stage's bottom band while it shows (the Toasts stand above it)
        <div data-toast-floor={stage ? '' : undefined}>
          <Note className="chat-note">{note}</Note>
        </div>
      )}
      <Composer
        key={roomKey} // another room: its own draft
        inputRef={inputRef}
        files={files}
        replyTo={replyTo}
        setReplyTo={setReplyTo}
        edit={edit}
        setEdit={setEdit}
        startEdit={startEdit}
        custom={custom}
        onModal={setModal}
        floor={stage}
      />
      <ChatModals modal={modal} onModal={setModal} />
    </DropZone>
  );
}
