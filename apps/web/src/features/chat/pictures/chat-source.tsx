// The chat's pictures in the image viewer (openspec: add-image-viewer): the viewer's source `chat`, a message's picture
// by its id and part — its own (an image, a GIF; never a sticker), its link preview's, or the n-th media of its
// document (`doc:n`, from the reader). It reads its message at each render (the picture gone: the frame closes, a
// Toast says so); its info box shows the message's text (links through the chat's menu, emoji, mentions), its reply
// bar answers the message, and the pencil's drawing comes back as a reply to it.
import { useMemo, useState } from 'react';
import type { MessageView } from '@slopesque/shared';
import { usePlayers } from '../../../app/players';
import { useStore } from '../../../app/store';
import { RichText } from '../../../design';
import type { CustomEmoji } from '../../../lib/emoji';
import { useLinkMenu } from '../../pickers/LinkMenu';
import { mentionMarks } from '../../../lib/mentions';
import { replyPath } from './draw';
import { pictureOf, type ViewerPart } from './model';
import { ReplyBar } from './ReplyBar';
import { leaveViewer, openViewer, registerViewerSource, type ViewerPlace } from '../../viewer/sources';
import { ViewerFrame } from '../../viewer/ViewerFrame';

/** A picture of the chat: its message's id and which of its pictures. */
export interface ChatPictureKey {
  id: number;
  part: ViewerPart;
}
declare module '../../viewer/sources' {
  interface ViewerKeys {
    chat: ChatPictureKey;
  }
}

registerViewerSource('chat', { render: (key, place) => <ChatPicture {...key} place={place} /> });

/** A click on a picture of the chat (or of a message's document, in the reader): the viewer. */
export const viewChatPicture = (id: number, part: ViewerPart) => openViewer('chat', { id, part });

function ChatPicture({ id, part, place }: ChatPictureKey & { place: ViewerPlace }) {
  const message = useStore(s => s.room?.chat.messages.find(m => m.id === id));
  const emoji = useStore(s => s.room?.emoji);
  const custom: CustomEmoji[] = useMemo(
    () => (emoji ?? []).map(e => ({ name: e.name, url: e.url, by: e.by ?? '' })),
    [emoji],
  );
  const p = usePlayers();
  const [busy, setBusy] = useState(false);
  const pic = useMemo(() => pictureOf(message, part), [message, part]);
  const from = message?.from ?? null,
    mine = p.isMe(from);
  const back = replyPath({
    room: place.room,
    id,
    mine,
    author: mine ? null : (p.members.get(from ?? '')?.name ?? null),
  });
  return (
    <ViewerFrame
      place={place}
      pic={pic}
      author={from}
      at={message?.at ?? 0}
      text={message?.text ? <MessageText m={message} custom={custom} /> : null}
      back={back}
      busy={busy}
    >
      {message && <ReplyBar m={message} custom={custom} onBusy={setBusy} />}
    </ViewerFrame>
  );
}

/** The message's text, as the chat shows it; a link asks where to open it (the Navigateur: the viewer leaves). */
function MessageText({ m, custom }: { m: MessageView; custom: CustomEmoji[] }) {
  const p = usePlayers(),
    links = useLinkMenu(leaveViewer);
  return (
    <>
      <RichText text={m.text} custom={custom} mentions={mentionMarks(m, p.members, p.me)} onLink={links.ask} />
      {links.menu}
    </>
  );
}
