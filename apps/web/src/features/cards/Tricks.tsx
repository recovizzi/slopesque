// The pieces of the games of tricks (the Tarot, the Coinche): the header's « à toi de … / à Léa de … » (TurnLine), a
// trick in the middle (each card above its player's name: TrickCards, `.cg-trick`), my pile of won tricks at the
// bottom right of the felt (WonPile: a card-sized place printed on the felt, then the backs and their count; the
// gathered trick flies to it), and tricks seen again over the darkened table while hovered (TricksView, a panel:
// `.tv-panel`, `.tv-head`). Their look: faces.css (the trick), won.css (the pile, the view).
import type { ReactNode } from 'react';
import { cls, cssVars } from '../../design';
import { CardBack } from './PlayingCard';
import { TableCard } from './TablePieces';

/** Whose turn, in the header's line: mine in bold. `lead`: what comes before it (« · »). */
export function TurnLine(p: {
  turn: string;
  me: string;
  name: (seat: string) => string;
  doing: string;
  lead?: string;
}) {
  const { turn, me, name, doing, lead = '' } = p;
  return turn === me ? (
    <>
      {lead || null}
      <b>{`à toi de ${doing}`}</b>
    </>
  ) : (
    `${lead}à ${name(turn)} de ${doing}`
  );
}

interface TrickCardsProps<C extends { id: string }> {
  plays: readonly { by: string; card: C }[];
  /** A card's face. */
  face: (card: C) => ReactNode;
  name: (seat: string) => string;
  /** The trick just taken, still on the table: dimmed. */
  closed?: boolean;
  /** Shown again (a view over the table), not on the felt: no flight finds its cards. */
  plain?: boolean;
}

/** A trick: each card above its player's name. */
export function TrickCards<C extends { id: string }>({ plays, face, name, closed, plain }: TrickCardsProps<C>) {
  return (
    <div className={cls('cg-trick', closed && 'is-closed')}>
      {plays.map(p => (
        <span key={p.card.id} className="cg-trick-card">
          <TableCard id={p.card.id} plain={plain}>
            {face(p.card)}
          </TableCard>
          <small>{name(p.by)}</small>
        </span>
      ))}
    </div>
  );
}

interface WonPileProps {
  count: number;
  /** My seat (`data-won` while hovering shows my tricks). */
  me: string;
  /** Hovering it shows tricks. */
  hover: boolean;
  title: string;
}

/** My own pile of won tricks: three backs at most, and their count. */
export function WonPile({ count, me, hover, title }: WonPileProps) {
  return (
    <div className={cls('won-pile', !count && 'is-empty')} data-won={hover ? me : undefined} title={title}>
      {count > 0 && (
        <>
          {Array.from({ length: Math.min(3, count) }, (_, k) => (
            <span key={k} className="won-card" style={cssVars({ k })}>
              <CardBack />
            </span>
          ))}
          <b className="won-n">{count}</b>
        </>
      )}
    </div>
  );
}

/** Tricks seen again over the darkened table, on a panel under its title. */
export const TricksView = ({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) => (
  <div className={cls('tricks-view', className)}>
    <div className="tv-panel">
      <p className="tv-head">{title}</p>
      {children}
    </div>
  </div>
);
