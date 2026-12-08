// The Trou du cul's table (openspec: card-games): the header, the other players around (their role, out or passed,
// their cards' count, the kick proposed after 30 s), the plays in the middle and the line under them, the round's
// results, then my hand and its buttons — or, watching, the way to a seat. The server deals, checks every play,
// makes the robots play and only ever sends me my own hand.
import { CARD_DIRECTIONS, CARD_GAME_NAMES } from '@slopesque/shared';
import { memo } from 'react';
import { Tdc as T } from '@slopesque/engines';
import { cls } from '../../../design';
import {
  lateOf,
  seatsAround,
  type JoinSeats,
  type Late,
  type Seated,
  type SeatLate,
  type TableActions,
  type WhoOf,
} from '../model';
import { CardTable } from '../CardTable';
import { CardBack } from '../PlayingCard';
import { SeatPill, Seats, TableBadge } from '../SeatPill';
import { TableHead } from '../TableHead';
import { TurnLine } from '../Tricks';
import { pileText, seatState } from './model';
import { TdcMe, TdcWatch } from './TdcMe';
import { TdcPlays, TdcResults } from './TdcPile';

const { ROLES } = T;

interface TdcTableProps {
  t: T.Tdc;
  /** My seat ('' : watching). */
  me: string;
  host: boolean;
  who: WhoOf;
  /** Who got each seat's points (the results). */
  paid: WhoOf;
  /** A player's turn lasting (not mine). */
  late: Late | null;
  seats: JoinSeats;
  act: TableActions;
}

export function TdcTable({ t, me, host, who, paid, late, seats, act }: TdcTableProps) {
  const over = t.turn === null,
    myTurn = !over && t.turn === me,
    others = seatsAround(t.seats, me, CARD_DIRECTIONS.tdc);
  const info = over ? (
    `Manche ${t.round} terminée`
  ) : (
    <>
      {`Manche ${t.round} · `}
      <TurnLine turn={t.turn!} me={me} name={id => who(id).name} doing="jouer" />
    </>
  );
  return (
    <CardTable
      myTurn={myTurn}
      head={
        <TableHead
          title={CARD_GAME_NAMES.tdc}
          info={info}
          start={t.startedAt}
          onRules={act.rules}
          onLeave={me ? act.leave : undefined}
        />
      }
      seats={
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
              onKick={act.kick}
            />
          ))}
        </Seats>
      }
      pile={<TdcPlays t={t} />}
      line={pileText(t, me, id => who(id).name)}
      me={me ? <TdcMe t={t} me={me} act={act} /> : <TdcWatch seats={seats} over={over} act={act} />}
      results={over && <TdcResults t={t} me={me} host={host} paid={paid} onDeal={act.deal} />}
    />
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
