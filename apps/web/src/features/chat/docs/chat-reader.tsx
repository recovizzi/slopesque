// A document of the chat in the reader (openspec: add-richtext-app, « Lire un document en entier »): the reader's
// source `chat`, a message by its room and id. Its head: its author, « Texte riche », its time and « (modifié à …) »;
// the document (an image opens the image viewer, over the reader: Escape is then the viewer's); its foot: the
// message's reactions, « Réagir » (the emoji window) and « Répondre » (the reader closes, the reply waits in the chat's
// field). It follows its message live, and closes when the message is gone (a Toast) or the room changes.
import { useEffect, useState } from 'react';
import type { MessageView } from '@slopesque/shared';
import { useStore } from '../../../app/store';
import { Button, IconButton, Timestamp } from '../../../design';
import { react } from '../actions';
import { EmojiPicker } from '../../pickers/emoji/EmojiPicker';
import { replyInChat } from '../insert';
import { Reactions } from '../messages/Reactions';
import { Author } from '../messages/Reply';
import { viewChatPicture } from '../pictures/chat-source';
import { docDataOf } from '../../../lib/message-data';
import { ReaderFrame } from '../../richtext/reader/ReaderFrame';
import { closeReader, leaveReader, openReader, registerReaderSource } from '../../richtext/reader/store';
import { useDocContext } from '../../richtext/useDocContext';

/** A document of the chat: its message's room and id. */
export interface ChatDocKey {
  room: string;
  id: number;
}
declare module '../../richtext/reader/store' {
  interface ReaderKeys {
    chat: ChatDocKey;
  }
}

registerReaderSource('chat', {
  render: (key, leaving) => <ReadChatDoc room={key.room} id={key.id} leaving={leaving} />,
});

/** « Lire en entier »: a message's document, in the reader. */
export const readChatDoc = (room: string, id: number) => openReader('chat', { room, id });

/** Closed at once when its room is left, with a word when its message is gone. */
function ReadChatDoc({ room, id, leaving }: ChatDocKey & { leaving: boolean }) {
  const here = useStore(s => s.room?.room.key === room);
  const m = useStore(s => (s.room?.room.key === room ? s.room.chat.messages.find(x => x.id === id) : undefined));
  const readable = !!m && !!docDataOf(m);
  useEffect(() => {
    if (here && readable) return;
    if (here) useStore.getState().toast('Ce document n’est plus disponible.', 'neutral');
    closeReader();
  }, [here, readable]);
  return here && m && readable ? <ReadView m={m} leaving={leaving} /> : null;
}

function ReadView({ m, leaving }: { m: MessageView; leaving: boolean }) {
  const data = docDataOf(m)!;
  const c = useDocContext(m.from, data.participants);
  const who = m.from ? c.members.get(m.from) : undefined;
  const [picking, setPicking] = useState<HTMLElement | null>(null);
  return (
    <ReaderFrame
      label={`Document de ${who?.name ?? 'un ancien joueur'} : ${m.text}`}
      leaving={leaving}
      doc={data.doc}
      pictures={data.pictures}
      from={m.from}
      participants={data.participants}
      onPicture={i => viewChatPicture(m.id, `doc:${i}`)}
      busy={!!picking}
      head={
        <>
          <Author id={m.from} members={c.members} me={c.me} />
          <span>Texte riche</span>
          <Timestamp at={m.at} />
          {m.editedAt && (
            <span>
              (modifié à <Timestamp at={m.editedAt} />)
            </span>
          )}
        </>
      }
      foot={
        <>
          <span className="rt-reader-reacts">
            <Reactions
              reactions={m.reactions}
              members={c.members}
              me={c.me}
              custom={c.custom}
              onReact={e => void react(m.id, e)}
            />
          </span>
          <IconButton icon="smile" label="Réagir" tip onClick={e => setPicking(picking ? null : e.currentTarget)} />
          <Button
            variant="ghost"
            icon="reply"
            onClick={() => {
              leaveReader();
              replyInChat(m);
            }}
          >
            Répondre
          </Button>
        </>
      }
    >
      {picking && <EmojiPicker anchor={picking} onPick={e => void react(m.id, e)} onClose={() => setPicking(null)} />}
    </ReaderFrame>
  );
}
