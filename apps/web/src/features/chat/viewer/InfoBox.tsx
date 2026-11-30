// The image viewer's info box, at the top left of its area (openspec: add-image-viewer): who sent the picture (his
// name in his colour, « Toi » for me), when (Timestamp: the full date in the library's tooltip) and the message's text,
// if any — one line folded (author · time), unfolded on hover and focus; a click pins it open (again: folds it), its
// chevron does the same with the keyboard (aria-expanded). Glass with a solid enough background to stay readable over
// the picture.
import { useState } from 'react';
import type { MessageView } from '@slopesque/shared';
import { usePlayers } from '../../../app/players';
import { cls, IconButton, RichText, Timestamp, Who } from '../../../design';
import type { CustomEmoji } from '../../../lib/emoji';
import { mentionMarks } from '../model';

export function InfoBox({ m, custom }: { m: MessageView; custom: CustomEmoji[] }) {
  const p = usePlayers();
  const [pinned, setPinned] = useState(false);
  const text = !!m.text;
  return (
    <div
      className={cls('viewer-info', text && 'has-text', pinned && 'is-pinned')}
      onClick={e => {
        if (text && !(e.target as Element).closest('a, button')) setPinned(!pinned);
      }}
    >
      <div className="viewer-info-head">
        <Who name={p.name(m.from)} hue={p.hue(m.from)} />
        <span className="viewer-info-dot" aria-hidden="true">
          ·
        </span>
        <Timestamp at={m.at} />
        {text && (
          <IconButton
            icon="chevronDown"
            size="sm"
            className="viewer-info-pin"
            label={pinned ? 'Replier le message' : 'Afficher tout le message'}
            tip
            aria-expanded={pinned}
            onClick={() => setPinned(!pinned)}
          />
        )}
      </div>
      {text && (
        <div className="viewer-info-text">
          <RichText text={m.text} custom={custom} mentions={mentionMarks(m, p.members, p.me)} />
        </div>
      )}
    </div>
  );
}
