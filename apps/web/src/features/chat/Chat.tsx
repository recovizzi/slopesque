// The chat (openspec: chat-activity, data-retention): its lines (messages/), the panels and the field at its bottom
// (composer/), a file dropped on it (a DropZone: any file, the upload panel says when it is not a picture), the
// windows its commands open. In the left drawer, or filling the stage in the Chat activity. A note under it answers a
// command or says what failed in the chat (to me only), 8 s; what fails elsewhere is a Toast (app/store.ts).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { MessageView } from '@slopesque/shared';
import { useStore } from '../../app/store';
import { DropZone, Note } from '../../design';
import { loadCodes, type CustomEmoji } from '../../lib/emoji';
import { ChatModals } from './ChatModals';
import { Composer } from './composer/Composer';
import { ChatPanels } from './composer/Panels';
import { useAttachments } from './composer/useAttachments';
import type { ChatModal } from './composer/useSend';
import { setPickerCustom } from './emoji/picker';
import { MessageList } from './messages/MessageList';

export { People } from './People';

const NOTE_MS = 8000;
const anyFile = () => true;

/** `stage`: the chat fills the stage (its field is then where the Toasts stand above); else it is in the drawer. */
export function Chat({ stage = false }: { stage?: boolean }) {
  const emoji = useStore(s => s.room!.emoji),
    roomKey = useStore(s => s.room!.room.key),
    note = useStore(s => s.note),
    set = useStore(s => s.set);
  const custom: CustomEmoji[] = useMemo(() => emoji.map(e => ({ name: e.name, url: e.url, by: e.by ?? '' })), [emoji]);
  const inputRef = useRef<HTMLInputElement>(null);
  const files = useAttachments(inputRef, custom);
  const [replyTo, setReplyTo] = useState<MessageView | null>(null);
  const [modal, setModal] = useState<ChatModal>(null);

  useEffect(() => {
    void loadCodes();
  }, []);
  useEffect(() => setPickerCustom(custom), [custom]);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => set({ note: '' }), NOTE_MS);
    return () => clearTimeout(t);
  }, [note, set]);

  return (
    <DropZone
      className="chat-box"
      label="Dépose ton image"
      icon="file"
      accept={anyFile}
      onFile={f => void files.choose(f)}
    >
      <MessageList
        custom={custom}
        onReply={m => {
          setReplyTo(m);
          inputRef.current?.focus();
        }}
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
        custom={custom}
        onModal={setModal}
        floor={stage}
      />
      <ChatModals modal={modal} onModal={setModal} />
    </DropZone>
  );
}
