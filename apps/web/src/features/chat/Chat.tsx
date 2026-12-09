// The chat (openspec: chat-activity, data-retention): its lines (messages/), the panels and the field at its bottom
// (composer/), a file dropped on it (a DropZone: any file, the upload panel says when it is not a picture), the
// windows its commands open. In the left drawer, or filling the stage in the Chat activity. A note under it answers a
// command or says what failed in the chat (to me only), 8 s; what fails elsewhere is a Toast (app/store.ts). Answering
// a message and editing mine (openspec: add-message-edit) exclude each other; a file dropped (or pasted: Composer)
// while editing is refused (a note): an edit adds emoji only, a picture goes in a new message.
import { useEffect, useEffectEvent } from 'react';
import { useCustomEmoji } from '../../app/session';
import { useStore } from '../../app/store';
import { DropZone, Note } from '../../design';
import { ChatModals } from './ChatModals';
import { Composer } from './composer/Composer';
import { ChatComposerProvider, useChatComposer } from './composer/context';
import { ChatPanels } from './composer/Panels';
import { EDITING_PICTURE_NOTE, useAttachments } from './composer/useAttachments';
import { editElsewhere } from './messages/lines';
import { MessageList } from './messages/MessageList';
import { onChatReply } from './insert';

const NOTE_MS = 8000;
const anyFile = () => true;

/** `stage`: the chat fills the stage (its field is then where the Toasts stand above); else it is in the drawer. */
export const Chat = ({ stage = false }: { stage?: boolean }) => (
  <ChatComposerProvider>
    <ChatBox stage={stage} />
  </ChatComposerProvider>
);

function ChatBox({ stage }: { stage: boolean }) {
  const roomKey = useStore(s => s.room!.room.key),
    note = useStore(s => s.note),
    setNote = useStore(s => s.setNote);
  const custom = useCustomEmoji();
  const composer = useChatComposer();
  const files = useAttachments(composer.inputRef, custom);

  // a reply asked from elsewhere (a document's reader: add-richtext-app): it waits in the field
  const replyFrom = useEffectEvent(composer.reply);
  useEffect(() => onChatReply(m => replyFrom(m)), []);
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
        if (composer.edit) setNote(EDITING_PICTURE_NOTE);
        else void files.choose(f);
      }}
    >
      <MessageList
        custom={custom}
        onReply={composer.reply}
        onEdit={m => (editElsewhere(m) ?? composer.startEdit)(m)} // a document: in its app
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
        files={files}
        custom={custom}
        floor={stage}
      />
      <ChatModals />
    </DropZone>
  );
}
