// The image viewer's info box, at the top left of its area (openspec: add-image-viewer), always open: who sent the
// picture (his name in his colour, « Toi » for me) · when (Timestamp: the full date in the library's tooltip), then
// the message's text below, if any. On the glass surface of the round buttons (light text, readable over the picture
// zoomed under it). Its element (`ref`) is measured: the ✕ moves past it.
import type { Ref } from 'react';
import type { MessageView } from '@slopesque/shared';
import { usePlayers } from '../../../app/players';
import { Glass, RichText, ScrollArea, Timestamp, Who } from '../../../design';
import type { CustomEmoji } from '../../../lib/emoji';
import { mentionMarks } from '../model';

export function InfoBox({ m, custom, ref }: { m: MessageView; custom: CustomEmoji[]; ref?: Ref<HTMLDivElement> }) {
  const p = usePlayers();
  return (
    <Glass ref={ref} className="viewer-info">
      <div className="viewer-info-head">
        <Who name={p.name(m.from)} hue={p.hue(m.from)} />
        <span className="viewer-info-dot" aria-hidden="true">
          ·
        </span>
        <Timestamp at={m.at} />
      </div>
      {m.text && (
        <ScrollArea className="viewer-info-scroll" viewClassName="viewer-info-text">
          <RichText text={m.text} custom={custom} mentions={mentionMarks(m, p.members, p.me)} />
        </ScrollArea>
      )}
    </Glass>
  );
}
