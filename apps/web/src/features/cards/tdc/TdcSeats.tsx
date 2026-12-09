// The other players around the Trou du cul's table: each one's pill (its role, out or passed, its cards' count, the
// kick proposed after 30 s), in their order from my left.
import { Tdc as T } from '@slopesque/engines';
import { CARD_DIRECTIONS } from '@slopesque/shared';
import { memo } from 'react';
import { cls } from '../../../design';
import { lateOf, seatsAround, type Late, type Seated, type SeatLate, type WhoOf } from '../model';
import { CardBack } from '../faces';
import { SeatPill, Seats, TableBadge } from '../SeatPill';
import { seatState } from './model';

const { ROLES } = T;

interface TdcSeatsProps {
  t: T.Tdc;
  /** My seat ('' : watching). */
  me: string;
  who: WhoOf;
  late: Late | null;
  onKick: () => void;
}

export function TdcSeats({ t, me, who, late, onKick }: TdcSeatsProps) {
  const others = seatsAround(t.seats, me, CARD_DIRECTIONS.tdc);
  return (
    <Seats n={others.length}>
      {others.map(id => (
        <TdcSeat
          key={id}
          id={id}
          {...who(id)}
          cards={t.hands[id]?.length ?? 0}
          turn={t.turn === id}
          state={seatState(t, id)}
          passed={t.passed.includes(id)}
          out={t.out.includes(id)}
          role={t.roles[id]}
          {...lateOf(late, id)}
          onKick={onKick}
        />
      ))}
    </Seats>
  );
}

interface TdcSeatProps extends Seated, SeatLate {
  id: string;
  cards: number;
  turn: boolean;
  state: string | null;
  passed: boolean;
  out: boolean;
  role: T.Role | undefined;
  onKick: () => void;
}

/** Another player's pill: drawn again only when something of his changes. */
const TdcSeat = memo(function TdcSeat({
  id,
  cards,
  turn,
  state,
  passed,
  out,
  role,
  lateSecs,
  lateVote,
  onKick,
  ...p
}: TdcSeatProps) {
  return (
    <SeatPill
      p={p}
      className={cls(turn && 'is-turn', passed && 'has-passed', out && 'is-out')}
      data-seat={id}
      data-fx-seat={p.user ?? undefined}
      sub={
        (role || state) && (
          <>
            {role && <TableBadge kind={role}>{ROLES[role].name}</TableBadge>}
            {state && <span className="seat-state">{state}</span>}
          </>
        )
      }
      side={
        <span className="seat-cards" title={`${cards} cartes`}>
          <CardBack className="mini" />
          <b>{cards}</b>
        </span>
      }
      lateSecs={lateSecs}
      lateVote={lateVote}
      onKick={onKick}
    />
  );
});
