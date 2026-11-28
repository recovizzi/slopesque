// The middle of the Trou du cul's table: the last plays, each slightly turned, the last on top (the trick just taken
// stays, dimmed, until the next play) — a play keeps its place in the page: the one below slides back — then the
// round's results over the table: each player's role and points (a robot's seat: none), and the next round.
import { Tdc as T } from '@slopesque/engines';
import { cls, cssVars, HostNext, ResultsPanel, ResultSteps, ScoreRow } from '../../../design';
import type { WhoOf } from '../model';
import { SeatLabel, TableBadge } from '../SeatPill';
import { TableCard } from '../TablePieces';
import { TableResults } from '../TableResults';
import { shownPlays, tdcSteps, tdcTitle, tilt } from './model';
import { TdcCard } from './TdcCard';

const { ROLES } = T;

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

/** The round's end over the table: who is Président, each player's role and points (a robot's seat: its icon, none),
 *  the points by role; the next round. */
export function TdcResults(props: { t: T.Tdc; me: string; host: boolean; paid: WhoOf; onDeal: () => void }) {
  const { t, me, host, paid, onDeal } = props;
  return (
    <TableResults label="Fin de la manche">
      <ResultsPanel
        title={tdcTitle(t, me, id => paid(id).name)}
        outcome={`Manche ${t.round} terminée`}
        breakdown={<ResultSteps steps={tdcSteps(t.out.some(id => paid(id).bot))} />}
        className="cg-results"
        footer={<HostNext host={host} action="cards-deal" onNext={onDeal} />}
      >
        {t.out.map(id => {
          const r = t.roles[id]!,
            p = paid(id);
          return (
            <ScoreRow
              key={id}
              color={p.color}
              who={<SeatLabel p={p} />}
              badge={<TableBadge kind={r}>{ROLES[r].name}</TableBadge>}
              points={p.bot ? null : ROLES[r].points}
              bot={p.bot}
            />
          );
        })}
      </ResultsPanel>
    </TableResults>
  );
}
