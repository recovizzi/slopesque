// My side of the Trou du cul's table: my hand in a fan (cards of one value chosen together), leave the table (a robot
// plays my hand), my role, the hint, pass or play — or, watching, the way to a seat: mine back, a robot's, or none.
import { Tdc as T } from '@slopesque/engines';
import { Button } from '../../../design';
import { Hand, useSelection } from '../Hand';
import type { JoinSeats, TableActions } from '../model';
import { TableBadge } from '../SeatPill';
import { LeaveTableButton, WatchBar } from '../TablePieces';
import { hint, joinText, pick } from './model';
import { TdcCard } from './TdcCard';

export function TdcMe({ t, me, act }: { t: T.Tdc; me: string; act: TableActions }) {
  const [chosen, choose] = useSelection(`${t.round}:${t.turn}`);
  const mine = t.hands[me] ?? [],
    sel = mine.filter(cd => chosen.has(cd.id)),
    myTurn = t.turn !== null && t.turn === me,
    role = t.roles[me];
  return (
    <>
      <Hand
        cards={mine.map(cd => ({ id: cd.id, face: <TdcCard card={cd} />, selected: chosen.has(cd.id) }))}
        onPick={id => choose(pick(mine, chosen, id))}
      />
      <div className="cg-actions">
        <LeaveTableButton onLeave={() => act.send('table:leave')} />
        {role && <TableBadge kind={role}>{T.ROLES[role].name}</TableBadge>}
        <span className="cg-hint">{hint(t, me, sel)}</span>
        <Button
          variant="ghost"
          data-action="cards-pass"
          disabled={!(myTurn && T.top(t))}
          onClick={() => act.send('cards:pass')}
        >
          Passer
        </Button>
        <Button
          data-action="cards-play"
          disabled={!(myTurn && T.canPlay(t, sel))}
          onClick={() => act.send('cards:play', { cards: [...chosen] })}
        >
          {`Jouer${sel.length ? ` (${sel.length})` : ''}`}
        </Button>
      </div>
    </>
  );
}

/** Watching: join the table, at a seat a robot plays (my own first); a full table: the error on the button. */
export function TdcWatch({ seats, over, act }: { seats: JoinSeats; over: boolean; act: TableActions }) {
  const { label, why } = joinText(seats, over);
  return <WatchBar text={`Tu regardes la partie. ${why}`} label={label} icon full={seats.full} onJoin={act.join} />;
}
