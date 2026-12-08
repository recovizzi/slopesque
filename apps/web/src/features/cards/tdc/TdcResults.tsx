// The Trou du cul's results over the table at the round's end: each player's role and points (a robot's seat: none),
// and the next round.
import { Tdc as T } from '@slopesque/engines';
import { HostNext, ResultsPanel, ResultSteps, ScoreRow } from '../../../design';
import type { WhoOf } from '../model';
import { SeatLabel, TableBadge } from '../SeatPill';
import { TableResults } from '../TableResults';
import { tdcSteps, tdcTitle } from './model';

const { ROLES } = T;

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
