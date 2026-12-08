// The skeleton of every card table, the game's pieces in its slots: `.cards-game` (the table, the flights' layer;
// `my-turn` while I have to play) › its header, then the felt (`.cg-table`: the seats around, the middle where the
// cards are played — `.cg-pile[data-pile]`, the flights land there —, the line under it, what else lies on the felt),
// then my side (`.cg-me`, the floor the Toasts stand on: `data-toast-floor`), then the results in the foreground, a
// direct child of `.cards-game` (TableResults: the table's last layer). The marks the animations read: dom.ts.
import type { ReactNode } from 'react';
import { cls } from '../../design';

interface CardTableProps {
  /** The game's own class, with `.cards-game` (`tarot`, `holdem`…). */
  className?: string;
  /** I have to play: the table says so (`my-turn`). */
  myTurn?: boolean;
  /** The header (TableHead). */
  head: ReactNode;
  /** The other seats around (Seats), and what goes along them (the Coinche's score). */
  seats: ReactNode;
  /** The felt's own class, with `.cg-table`. */
  tableClassName?: string;
  /** The middle of the table: the cards played. */
  pile: ReactNode;
  /** The middle's own class, with `.cg-pile`. */
  pileClassName?: string;
  /** The line under the middle (`.cg-pile-text`); null: none. */
  line?: ReactNode;
  /** On the felt, after the line: my pile of won tricks, a player's tricks seen again, my bet. */
  felt?: ReactNode;
  /** My side: my hand and its buttons, or the way to a seat. */
  me: ReactNode;
  /** The results in the foreground (TableResults), when the round is over. */
  results?: ReactNode;
}

export function CardTable(p: CardTableProps) {
  return (
    <div className={cls('cards-game', p.className, p.myTurn && 'my-turn')}>
      {p.head}
      <div className={cls('cg-table', p.tableClassName)}>
        {p.seats}
        <div className={cls('cg-pile', p.pileClassName)} data-pile="">
          {p.pile}
        </div>
        {p.line !== null && p.line !== undefined && p.line !== false && <p className="cg-pile-text">{p.line}</p>}
        {p.felt}
      </div>
      <div className="cg-me" data-toast-floor="">
        {p.me}
      </div>
      {p.results}
    </div>
  );
}
