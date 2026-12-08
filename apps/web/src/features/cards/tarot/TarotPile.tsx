// The middle of the Tarot's table: the chien shown, or the trick (each card above its player's name; the trick just
// taken stays until it goes to its winner). The deal's count: TarotResults, over the table.
import { Tarot as TA } from '@slopesque/engines';
import { TableCard } from '../TablePieces';
import { TrickCards } from '../Tricks';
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
      <div className="cg-trick dog">
        {t.chien.map(cd => (
          <TableCard key={cd.id} id={cd.id}>
            <TarotCard card={cd} />
          </TableCard>
        ))}
      </div>
    );
  if (t.phase === 'play')
    return (
      <TrickCards
        plays={closedTrick(t, showLast) ? t.lastTrick : t.trick}
        face={card => <TarotCard card={card} />}
        name={name}
      />
    );
  return null;
}
