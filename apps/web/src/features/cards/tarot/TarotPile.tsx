// The middle of the Tarot's table: the chien shown, the trick (each card above its player's name; the trick just
// taken stays until it goes to its winner), or the deal's count — each player's mark, the next deal.
import { Tarot as TA } from '@slopesque/engines';
import { HostNext, ResultsPanel, ScoreRow } from '../../../design';
import type { WhoOf } from '../model';
import { TableBadge } from '../SeatPill';
import { TableCard } from '../TablePieces';
import { closedTrick, resultLine, resultTitle } from './model';
import { TarotCard } from './TarotCard';

type Tarot = TA.Tarot;

interface TarotPileProps {
  t: Tarot;
  host: boolean;
  who: WhoOf;
  name: (seat: string) => string;
  showLast: boolean;
  onDeal: () => void;
}

export function TarotPile({ t, host, who, name, showLast, onDeal }: TarotPileProps) {
  if (t.phase === 'dog')
    return (
      <div className="tarot-trick dog">
        {t.chien.map(cd => (
          <TableCard key={cd.id} id={cd.id}>
            <TarotCard card={cd} />
          </TableCard>
        ))}
      </div>
    );
  if (t.phase === 'play')
    return (
      <div className="tarot-trick">
        {(closedTrick(t, showLast) ? t.lastTrick : t.trick).map(p => (
          <span key={p.card.id} className="trick-card">
            <TableCard id={p.card.id}>
              <TarotCard card={p.card} />
            </TableCard>
            <small>{name(p.by)}</small>
          </span>
        ))}
      </div>
    );
  if (t.phase !== 'done') return null;
  const next = (waiting: string | null) => (
    <HostNext host={host} label="Donne suivante" waiting={waiting} action="cards-deal" onNext={onDeal} />
  );
  if (!t.result) return <ResultsPanel title={t.note} className="cg-results" footer={next(null)} />;
  const r = t.result;
  return (
    <ResultsPanel
      title={resultTitle(t, name)}
      note={resultLine(t)}
      className="cg-results tarot-results"
      footer={next("L'hôte lance la donne suivante.")}
    >
      {t.seats.map(id => (
        <ScoreRow
          key={id}
          color={who(id).color}
          who={name(id)}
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
  );
}
