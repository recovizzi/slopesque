// The image viewer's info box, at the top left of its area (openspec: add-image-viewer), always open: who the picture
// is from (his name in his colour, « Toi » for me) · when (Timestamp: the full date in the library's tooltip), then its
// source's text below, if any (a chat message's text; a proposition's title). On the glass surface of the round
// buttons (light text, readable over the picture zoomed under it). Its element (`ref`) is measured: the ✕ moves past
// it.
import type { ReactNode, Ref } from 'react';
import { usePlayers } from '../../../app/players';
import { Glass, ScrollArea, Timestamp, Who } from '../../../design';

export function InfoBox({
  author,
  at,
  text,
  ref,
}: {
  author: string | null;
  at: number;
  /** Under the head (null: nothing). */
  text: ReactNode;
  ref?: Ref<HTMLDivElement>;
}) {
  const p = usePlayers();
  return (
    <Glass ref={ref} className="viewer-info">
      <div className="viewer-info-head">
        <Who name={p.name(author)} hue={p.hue(author)} />
        <span className="viewer-info-dot" aria-hidden="true">
          ·
        </span>
        <Timestamp at={at} />
      </div>
      {text && (
        <ScrollArea className="viewer-info-scroll" viewClassName="viewer-info-text">
          {text}
        </ScrollArea>
      )}
    </Glass>
  );
}
