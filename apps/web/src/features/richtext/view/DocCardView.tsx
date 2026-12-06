// A document's card, presentational (openspec: add-richtext-app, « Document dans le chat »; add-proposals-app, design
// decision 2): its head (the host's: the chat's icon, title and « Texte riche · … »; a proposal's author and title),
// its first lines fading out (cardBlocks, rendered by DocView: never Tiptap), the thumbnail of its first picture (still:
// a GIF moves only in the reader), and its actions (the host's: « Lire en entier », « Modifier · encore N min »). It
// reads neither the store nor the network: the chat's DocCard mounts it, a proposal's card will.
import type { ReactNode } from 'react';
import { cardBlocks, type DocPicture, type RichDoc } from '@slopesque/shared';
import { cls, Panel } from '../../../design';
import { thumbOf } from '../model';
import type { DocContext } from './DocInline';
import { DocView } from './DocView';
import { StillThumb } from './StillThumb';

export interface DocCardViewProps {
  /** The top of the card (its icon, its title, what it says of the document). */
  head: ReactNode;
  doc: RichDoc;
  pictures: Record<string, DocPicture | null>;
  /** How its mentions, emoji and links read. */
  c: DocContext;
  /** Its buttons, under it. */
  actions: ReactNode;
  /** The thumbnail when its host already has it (a list's card holds only the first lines, the server made the
   *  thumbnail from the whole document); absent: made from `doc`. */
  thumb?: { src: string; moving: boolean } | null;
  /** The title and the text together open the document: a button for the pointer and the keyboard (Entrée, Espace),
   *  named `label`. Absent: the host's own buttons only. */
  open?: { title: ReactNode; label: string; onOpen: () => void };
  /** The host's placement (its width, its lines). */
  className?: string;
}

export function DocCardView({ head, doc, pictures, c, actions, thumb: given, open, className }: DocCardViewProps) {
  const thumb = given === undefined ? thumbOf({ doc, pictures }) : given,
    lines = cardBlocks(doc);
  const body = (lines.length > 0 || thumb) && (
    <div className="rt-card-body">
      {lines.length > 0 && <DocView doc={doc} pictures={pictures} c={c} only={lines} className="rt-card-text" />}
      {thumb && <StillThumb src={thumb.src} moving={thumb.moving} />}
    </div>
  );
  return (
    <Panel pad="sm" className={cls('rt-card', lines.some(b => b.type === 'table') && 'has-table', className)}>
      <div className="rt-card-head">{head}</div>
      {open ? (
        <div
          className="rt-card-open"
          role="button"
          tabIndex={0}
          aria-label={open.label}
          onClick={open.onOpen}
          onKeyDown={e => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            open.onOpen();
          }}
        >
          {open.title}
          {body}
        </div>
      ) : (
        body
      )}
      <div className="rt-card-actions">{actions}</div>
    </Panel>
  );
}
