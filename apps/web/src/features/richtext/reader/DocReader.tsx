// The document's reader (openspec: add-richtext-app, « Lire un document en entier », « Aperçu »): the library's large
// reading window over everything under the panel's header. « Lire en entier »: its author, « Texte riche », its time
// and « (modifié à …) », the document (a link asks where to open it; an image opens the image viewer, over the reader:
// Escape is then the viewer's), its message's reactions, « Réagir » (the emoji window) and « Répondre » (the reader
// closes, the reply waits in the chat's field). It follows its message live, and closes when the message is gone (a
// Toast) or the room changes. « Aperçu »: the app's draft as the room will read it, « Continuer à écrire » and the
// app's action (greyed with its reason); its links through the chat's menu too, never a tab at once. While a menu or
// the image viewer is open, Escape is theirs.
import { useEffect, useState } from 'react';
import { docSummary, type MessageView } from '@slopesque/shared';
import { useStore } from '../../../app/store';
import { Badge, Button, IconButton, Reader, Timestamp } from '../../../design';
import { react } from '../../chat/actions';
import { EmojiPicker } from '../../chat/emoji/EmojiPicker';
import { replyInChat } from '../../chat/insert';
import { useLinkMenu } from '../../chat/messages/LinkMenu';
import { Reactions } from '../../chat/messages/Reactions';
import { Author } from '../../chat/messages/Reply';
import { openViewer } from '../../chat/viewer/actions';
import { docDataOf } from '../model';
import { useDocContext } from '../useDocContext';
import { DocView } from '../view/DocView';
import { closeReader, leaveReader, useDocReader, type PreviewAction } from './store';
import type { Draft } from '../model';

export function DocReaderHost() {
  const target = useDocReader(s => s.target),
    leaving = useDocReader(s => s.leaving);
  if (!target) return null;
  return target.kind === 'read' ? (
    <ReadDoc key={`${target.room}:${target.id}`} room={target.room} id={target.id} leaving={leaving} />
  ) : (
    <PreviewDoc draft={target.draft} action={target.action} leaving={leaving} />
  );
}

/** Closed at once when its room is left, with a word when its message is gone. */
function ReadDoc({ room, id, leaving }: { room: string; id: number; leaving: boolean }) {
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
  const viewer = useStore(s => !!s.viewer);
  const links = useLinkMenu(leaveReader);
  const c = useDocContext(m.from, data.participants, {
    onLink: links.ask,
    onPicture: i => openViewer(m.id, `doc:${i}`),
  });
  const who = m.from ? c.members.get(m.from) : undefined;
  const [picking, setPicking] = useState<HTMLElement | null>(null);
  return (
    <Reader
      label={`Document de ${who?.name ?? 'un ancien joueur'} : ${m.text}`}
      className="rt-reader"
      onDismiss={leaveReader}
      leaving={leaving}
      onClosed={closeReader}
      escape={!viewer && !picking && !links.menu}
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
      <DocView doc={data.doc} pictures={data.pictures} c={c} />
      {links.menu}
      {picking && <EmojiPicker anchor={picking} onPick={e => void react(m.id, e)} onClose={() => setPicking(null)} />}
    </Reader>
  );
}

function PreviewDoc({ draft, action, leaving }: { draft: Draft; action: PreviewAction; leaving: boolean }) {
  const links = useLinkMenu(leaveReader);
  const c = useDocContext(useStore.getState().account?.id ?? null, undefined, { onLink: links.ask });
  return (
    <Reader
      label="Aperçu du document"
      className="rt-reader"
      onDismiss={leaveReader}
      leaving={leaving}
      onClosed={closeReader}
      escape={!links.menu}
      head={
        <>
          <Badge tone="accent" icon="eye">
            Aperçu
          </Badge>
          <span>Tel que le salon le lira · rien n’est encore envoyé</span>
        </>
      }
      foot={
        <>
          <span className="rt-reader-info">{docSummary(draft.doc)}</span>
          <Button variant="ghost" onClick={leaveReader}>
            Continuer à écrire
          </Button>
          <Button
            icon="send"
            aria-disabled={action.reason ? true : undefined}
            data-tip={action.reason ?? undefined}
            onClick={() => {
              if (action.reason) return;
              action.run();
            }}
          >
            {action.label}
          </Button>
        </>
      }
    >
      <DocView doc={draft.doc} pictures={draft.pictures} c={c} />
      {links.menu}
    </Reader>
  );
}
