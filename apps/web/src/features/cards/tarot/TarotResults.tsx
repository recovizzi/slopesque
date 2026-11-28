// The Tarot's deal count over the table (openspec card-games, « Résultats d'une donne au premier plan », « Résultats
// lisibles d'un coup d'œil »): who won or fell and by how much, each player's mark (his role, a robot's icon), the
// contract, the points to make and made; the computation and who pays whom on demand; the next deal. Everyone
// passed: the note and the next deal.
import { Tarot as TA } from '@slopesque/engines';
import { HostNext, Note, ResultsPanel, ResultSteps, ScoreRow } from '../../../design';
import type { WhoOf } from '../model';
import { SeatLabel, TableBadge } from '../SeatPill';
import { TableResults } from '../TableResults';
import { tarotCount, tarotOutcome, tarotShare, tarotSteps, tarotTitle } from './results';

interface TarotResultsProps {
  t: TA.Tarot;
  /** My seat ('' : watching). */
  me: string;
  host: boolean;
  who: WhoOf;
  name: (seat: string) => string;
  onDeal: () => void;
}

export function TarotResults({ t, me, host, who, name, onDeal }: TarotResultsProps) {
  const next = (waiting: string | null) => (
    <HostNext host={host} label="Donne suivante" waiting={waiting} action="cards-deal" onNext={onDeal} />
  );
  const r = t.result;
  if (!r)
    return (
      <TableResults label="Fin de la donne">
        <ResultsPanel title={t.note} className="cg-results" footer={next(null)} />
      </TableResults>
    );
  return (
    <TableResults label="Fin de la donne">
      <ResultsPanel
        title={tarotTitle(t, me, name)}
        outcome={tarotOutcome(t)}
        tone={r.won ? 'ok' : 'danger'}
        className="cg-results tarot-results"
        breakdown={<ResultSteps steps={tarotSteps(t)} />}
        details={
          <>
            <ResultSteps steps={tarotCount(t)} />
            <Note align="center">{tarotShare(t, me)}</Note>
          </>
        }
        footer={next("L'hôte lance la donne suivante.")}
      >
        {t.seats.map(id => (
          <ScoreRow
            key={id}
            color={who(id).color}
            who={<SeatLabel p={{ name: name(id), bot: who(id).bot }} />}
            badge={
              id === r.taker ? (
                <TableBadge kind="president">Preneur</TableBadge>
              ) : id === r.partner ? (
                <TableBadge kind="vice">Partenaire</TableBadge>
              ) : (
                <TableBadge>Défense</TableBadge>
              )
            }
            points={r.marks[id]!}
            zero="0"
          />
        ))}
      </ResultsPanel>
    </TableResults>
  );
}
