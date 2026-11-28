// The middle of the Tarot's table: the chien shown, or the trick (each card above its player's name; the trick just
// taken stays until it goes to its winner). The deal's count: TarotResults, over the table.
import { Tarot as TA } from '@slopesque/engines';
import { TableCard } from '../TablePieces';
import { closedTrick } from './model';
import { TarotCard } from './TarotCard';

type Tarot = TA.Tarot;

interface TarotPileProps {
  t: Tarot;
  name: (seat: string) => string;
  showLast: boolean;
}

export function TarotPile({ t, name, showLast }: TarotPileProps) {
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
  return null;
}
