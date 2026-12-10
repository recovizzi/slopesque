// A proposition folded in the list (openspec: add-proposals-app, « Carte d'une proposition »): the document card of the
// chat (DocCardView) — its author and time, « · modifiée », for its author alone the 15 minutes of « encore N min »,
// « Modifier » and « Supprimer »; the title and the first lines, the still thumbnail —, then its crowns, their words and
// « Lire ». A click on the title or the text (Entrée, Espace) reads it.
import { memo, useMemo } from 'react';
import type { MemberView, ProposalCardView } from '@slopesque/shared';
import { useServerNow } from '../../app/clock';
import { Button, IconButton } from '../../design';
import { DocCardView, useDocContext } from '../richtext';
import { OFFLINE } from '../../lib/text';
import { Byline } from './Byline';
import { ago, ownLeft } from './model';
import { Rating } from './Rating';

interface Props {
  card: ProposalCardView;
  me: string;
  members: ReadonlyMap<string, MemberView>;
  offline: boolean;
  onOpen: (id: number) => void;
  onRate: (id: number, value: number) => void;
  onEdit: (id: number) => void;
  onDelete: (card: ProposalCardView) => void;
}

export const ProposalCard = memo(function ProposalCard({
  card,
  me,
  members,
  offline,
  onOpen,
  onRate,
  onEdit,
  onDelete,
}: Props) {
  const now = useServerNow(5000);
  const left = ownLeft(card, me, now);
  const c = useDocContext(card.author);
  // the card holds its first lines only (the server's `cardBlocks`): a document of them, for the same rendering
  const doc = useMemo(
    () => ({ v: 1 as const, title: card.title, content: card.cardBlocks }),
    [card.title, card.cardBlocks],
  );
  const thumb = useMemo(
    () => (card.thumbnail ? { src: card.thumbnail.src, moving: card.thumbnail.animated } : null),
    [card.thumbnail],
  );
  return (
    <DocCardView
      className={card.author === me ? 'proposal-card is-mine' : 'proposal-card'}
      doc={doc}
      pictures={card.pictures}
      c={c}
      thumb={thumb}
      head={
        <div className="proposal-head">
          <Byline author={card.author} me={me} members={members} />
          <span className="proposal-by">
            · <span title={new Date(card.at).toLocaleString('fr-FR')}>{ago(card.at, now)}</span>
            {card.editedAt !== null && ' · modifiée'}
          </span>
          {left > 0 && (
            <span className="proposal-own">
              <span className="proposal-left">encore {left} min</span>
              <Button
                size="sm"
                variant="ghost"
                icon="pencil"
                disabled={offline}
                data-tip={offline ? OFFLINE : undefined}
                onClick={() => onEdit(card.id)}
              >
                Modifier
              </Button>
              <IconButton
                size="sm"
                icon="trash"
                label="Supprimer"
                tip
                disabled={offline}
                onClick={() => onDelete(card)}
              />
            </span>
          )}
        </div>
      }
      open={{
        label: `Lire la proposition : ${card.title}`,
        onOpen: () => onOpen(card.id),
        title: <strong className="proposal-title">{card.title}</strong>,
      }}
      actions={
        <div className="proposal-foot">
          <Rating title={card.title} rating={card.rating} offline={offline} onRate={v => onRate(card.id, v)} />
          <Button
            size="sm"
            variant="ghost"
            icon="eye"
            aria-label={`Lire : ${card.title}`}
            onClick={() => onOpen(card.id)}
          >
            <span className="proposal-read">Lire</span>
          </Button>
        </div>
      }
    />
  );
});
