// The image viewer's frame (openspec: add-image-viewer): what every source renders its picture in — the library's
// Lightbox, named « Image de Léa », its content (the picture, its controls, the info box). The picture gone (taken off
// by its author, its message or its proposition removed, a preview without its image), it closes and a Toast says so
// (unless its source says it otherwise); another room closes it without a word. Escape, a click on the backdrop and
// its ✕ close it (fading out); while a window of the source is open over it (the chat's emoji picker), Escape is
// that window's.
import { useEffect, useState, type ReactNode } from 'react';
import { usePlayers } from '../../../app/players';
import { useStore } from '../../../app/store';
import { Lightbox } from '../../../design';
import type { ReturnPath } from '../../apps/open';
import { REMOVED } from './actions';
import type { Picture } from './model';
import { closeViewer, leaveViewer, type ViewerPlace } from './sources';
import { ViewerContent } from './ViewerContent';

export interface ViewerFrameProps {
  place: ViewerPlace;
  /** The picture now: undefined while it comes, null once it is gone. */
  pic: Picture | null | undefined;
  /** The Toast's words once the picture is gone (null: none — its source says it). */
  lost?: string | null;
  /** Who the picture is from (a member's id; null: a former player) and when (ms). */
  author: string | null;
  at: number;
  /** The info box's text under its head (null: none). */
  text: ReactNode;
  /** Dessin's return path for the pencil (null: none, the drawing stays in Dessin). */
  back: ReturnPath | null;
  /** A window of the source is open over it: Escape is its own. */
  busy?: boolean;
  /** The source's windows, at the bottom of the area (the chat's reply bar). */
  children?: ReactNode;
}

export function ViewerFrame({ place, pic, lost = REMOVED, author, at, text, back, busy, children }: ViewerFrameProps) {
  const room = useStore(s => s.room?.room.key ?? null);
  const p = usePlayers();
  // the thumbnail it opened from (focused by the click or the key): read at the first render, before the focus moves
  const [from] = useState(() => (typeof document === 'undefined' ? null : document.activeElement));
  const elsewhere = room !== place.room,
    gone = pic === null;

  useEffect(() => {
    if (elsewhere) closeViewer();
    else if (gone && !place.leaving) {
      if (lost) useStore.getState().toast(lost, 'neutral');
      leaveViewer();
    }
  }, [elsewhere, gone, place.leaving, lost]);

  const label = `Image de ${p.name(author)}`;
  return (
    <Lightbox
      label={label}
      className="viewer"
      onDismiss={leaveViewer}
      leaving={place.leaving || gone}
      onClosed={closeViewer}
      escape={!busy}
    >
      {pic && (
        <ViewerContent
          pic={pic}
          label={label}
          author={author}
          at={at}
          text={text}
          back={back}
          from={from}
          onClose={leaveViewer}
        >
          {children}
        </ViewerContent>
      )}
    </Lightbox>
  );
}
