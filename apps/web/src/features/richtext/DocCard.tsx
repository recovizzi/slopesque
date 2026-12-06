// A document in the chat (openspec: add-richtext-app, « Document dans le chat »): a card — the app's icon in its colour,
// the title, « Texte riche · 1 724 caractères · 2 images » and « (modifié à …) », its first lines fading out, the
// thumbnail of its first picture (still: a GIF moves only in the reader) —, « Lire en entier » (the reader), and for
// its author while it may be edited, « Modifier · encore N min » (the app opens on it). Never Tiptap: the card renders
// the document with React (view/DocView).
import type { ReactNode } from 'react';
import { DOC_EDIT_WINDOW, cardBlocks, docSummary, type MemberView, type MessageView } from '@slopesque/shared';
import { useServerNow } from '../../app/hooks';
import { useStore } from '../../app/store';
import { Button, cls, cssVars, Icon, Panel, RichText } from '../../design';
import type { CustomEmoji } from '../../lib/emoji';
import { appColor, appOf } from '../apps/registry';
import { APP, docDataOf, minutesLeft, thumbOf } from './model';
import { openReader } from './reader/store';
import { StillThumb } from './StillThumb';
import type { DocContext } from './view/DocInline';
import { DocView } from './view/DocView';

interface Props {
  m: MessageView;
  members: Map<string, MemberView>;
  me: string;
  custom: CustomEmoji[];
  /** The chat's « (modifié à 14:35) ». */
  edited: ReactNode;
  /** Mine, still editable: « Modifier · encore N min ». */
  onEdit?: () => void;
  onLink?: DocContext['onLink'];
}

const app = appOf(APP);
const ICON = app ? cssVars({ c: appColor(app) }) : undefined;

/** « Modifier · encore N min », counted on the server's clock. */
function EditButton({ at, onEdit }: { at: number; onEdit: () => void }) {
  const now = useServerNow(5000);
  const left = minutesLeft(at + DOC_EDIT_WINDOW, now);
  if (!left) return null;
  return (
    <Button size="sm" variant="ghost" icon="pencil" onClick={onEdit}>
      Modifier · encore {left} min
    </Button>
  );
}

export function DocCard({ m, members, me, custom, edited, onEdit, onLink }: Props) {
  const room = useStore(s => s.room?.room.key);
  const data = docDataOf(m);
  if (!data) return null;
  const c: DocContext = { members, me, custom, mine: m.from === me, participants: data.participants ?? [], onLink };
  const thumb = thumbOf(data),
    lines = cardBlocks(data.doc);
  return (
    <Panel pad="sm" className={cls('rt-card', lines.some(b => b.type === 'table') && 'has-table')}>
      <div className="rt-card-head">
        <span className="rt-card-icon" style={ICON}>
          <Icon name="richText" />
        </span>
        <span className="rt-card-titles">
          <strong className="rt-card-title">
            <RichText text={m.text} custom={custom} links={false} />
          </strong>
          <span className="rt-card-meta">
            Texte riche · {docSummary(data.doc)}
            {edited}
          </span>
        </span>
      </div>
      {(lines.length > 0 || thumb) && (
        <div className="rt-card-body">
          {lines.length > 0 && (
            <DocView doc={data.doc} pictures={data.pictures} c={c} only={lines} className="rt-card-text" />
          )}
          {thumb && <StillThumb src={thumb.src} moving={thumb.moving} />}
        </div>
      )}
      <div className="rt-card-actions">
        <Button size="sm" variant="ghost" icon="eye" onClick={() => room && openReader(room, m.id)}>
          Lire en entier
        </Button>
        {onEdit && <EditButton at={m.at} onEdit={onEdit} />}
      </div>
    </Panel>
  );
}
