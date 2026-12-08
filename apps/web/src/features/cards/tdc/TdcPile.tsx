// The middle of the Trou du cul's table: the last plays, each slightly turned, the last on top (the trick just taken
// stays, dimmed, until the next play) — a play keeps its place in the page: the one below slides back.
import { Tdc as T } from '@slopesque/engines';
import { cls, cssVars } from '../../../design';
import { TableCard } from '../TablePieces';
import { shownPlays, tilt } from './model';
import { TdcCard } from './TdcCard';

export function TdcPlays({ t }: { t: T.Tdc }) {
  const { closed, plays } = shownPlays(t);
  return plays.map((p, k) => (
    <div
      key={p.cards[0]!.id}
      className={cls('play', k === plays.length - 1 && 'is-last', closed && 'is-closed')}
      style={cssVars({ t: `${tilt(p.cards)}deg` })}
    >
      {p.cards.map(cd => (
        <TableCard key={cd.id} id={cd.id}>
          <TdcCard card={cd} />
        </TableCard>
      ))}
    </div>
  ));
}
