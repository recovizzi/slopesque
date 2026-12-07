// A document in the chat (openspec: add-richtext-app, « Document dans le chat »): its card (view/DocCardView) — the
// app's icon in its colour, the title, « Texte riche · 1 724 caractères · 2 images » and « (modifié à …) », its first
// lines, its thumbnail —, « Lire en entier » (the reader, source `chat`), and for its author while it may be edited,
// « Modifier · encore N min » (the app opens on it).
import type { ReactNode } from 'react';
import { DOC_EDIT_WINDOW, docSummary, type MemberView, type MessageView } from '@slopesque/shared';
import { useServerNow } from '../../../app/hooks';
import { Button, cssVars, Icon, RichText } from '../../../design';
import type { CustomEmoji } from '../../../lib/emoji';
import { appColor, appOf } from '../../apps/catalog';
import { readChatDoc } from './chat-reader';
import { docDataOf } from '../../../lib/message-data';
import { APP, minutesLeft } from '../../richtext/model';
import { DocCardView } from '../../richtext/view/DocCardView';
import type { DocContext } from '../../richtext/view/DocInline';
import { useRoomKey } from '../../../app/session';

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
  const room = useRoomKey();
  const data = docDataOf(m);
  if (!data) return null;
  const c: DocContext = { members, me, custom, mine: m.from === me, participants: data.participants ?? [], onLink };
  return (
    <DocCardView
      doc={data.doc}
      pictures={data.pictures}
      c={c}
      head={
        <>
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
        </>
      }
      actions={
        <>
          <Button size="sm" variant="ghost" icon="eye" onClick={() => room && readChatDoc(room, m.id)}>
            Lire en entier
          </Button>
          {onEdit && <EditButton at={m.at} onEdit={onEdit} />}
        </>
      }
    />
  );
}
