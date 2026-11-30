// The image viewer (openspec: add-image-viewer): opened by a click on a picture of the chat (an image, a GIF, a link
// preview's image; never a sticker: actions.ts openViewer), shown by the shell over everything under the panel's
// header (a Lightbox in `.main`: the left drawer and the activity dimmed). It reads its message at each render: the
// picture gone (taken off by its author, the message removed, the preview without its image), it closes and a Toast
// says so; another room closes it without a word. Escape, a click on the backdrop and its ✕ close it (fading out).
import { useEffect, useMemo, useState } from 'react';
import type { MessageView } from '@slopesque/shared';
import { usePlayers } from '../../../app/players';
import { useStore, type ViewerTarget } from '../../../app/store';
import { Lightbox } from '../../../design';
import type { CustomEmoji } from '../../../lib/emoji';
import { closeViewer, leaveViewer, REMOVED } from './actions';
import { pictureOf } from './model';
import { ViewerContent } from './ViewerContent';

export function ImageViewer() {
  const target = useStore(s => s.viewer);
  const message = useStore(s => (s.viewer ? s.room?.chat.messages.find(m => m.id === s.viewer!.id) : undefined));
  const room = useStore(s => s.room?.room.key ?? null);
  if (!target) return null;
  return <Viewer key={`${target.room}:${target.id}:${target.part}`} target={target} message={message} room={room} />;
}

function Viewer({ target, message, room }: { target: ViewerTarget; message?: MessageView; room: string | null }) {
  const emoji = useStore(s => s.room?.emoji);
  const custom: CustomEmoji[] = useMemo(
    () => (emoji ?? []).map(e => ({ name: e.name, url: e.url, by: e.by ?? '' })),
    [emoji],
  );
  const p = usePlayers();
  // the thumbnail it opened from (focused by the click or the key): read at the first render, before the focus moves
  const [from] = useState(() => (typeof document === 'undefined' ? null : document.activeElement));
  const [busy, setBusy] = useState(false);
  const pic = useMemo(() => pictureOf(message, target.part), [message, target.part]);
  const elsewhere = room !== target.room,
    gone = !pic;

  useEffect(() => {
    if (elsewhere) closeViewer();
    else if (gone && !target.leaving) {
      useStore.getState().toast(REMOVED, 'neutral');
      leaveViewer();
    }
  }, [elsewhere, gone, target.leaving]);

  const label = `Image de ${p.name(message?.from)}`;
  return (
    <Lightbox
      label={label}
      className="viewer"
      onDismiss={leaveViewer}
      leaving={target.leaving || gone}
      onClosed={closeViewer}
      escape={!busy}
    >
      {pic && message && (
        <ViewerContent
          m={message}
          pic={pic}
          label={label}
          custom={custom}
          from={from}
          onClose={leaveViewer}
          onBusy={setBusy}
        />
      )}
    </Lightbox>
  );
}
