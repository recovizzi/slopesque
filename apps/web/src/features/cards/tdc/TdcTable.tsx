// The Trou du cul's table (openspec: card-games): the header, the other players around (their role, out or passed,
// their cards' count, the kick proposed after 30 s), the plays in the middle and the line under them, the round's
// results, then my hand and its buttons — or, watching, the way to a seat. The server deals, checks every play,
// makes the robots play and only ever sends me my own hand.
import { CARD_GAME_NAMES } from '@slopesque/shared';
import { Tdc as T } from '@slopesque/engines';
import type { JoinSeats, Late, TableActions, WhoOf } from '../model';
import { CardTable } from '../CardTable';
import { TableHead } from '../TableHead';
import { TurnLine } from '../Tricks';
import { pileText } from './model';
import { TdcMe, TdcWatch } from './TdcMe';
import { TdcPlays } from './TdcPile';
import { TdcResults } from './TdcResults';
import { TdcSeats } from './TdcSeats';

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
    myTurn = !over && t.turn === me;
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
      seats={<TdcSeats t={t} me={me} who={who} late={late} onKick={act.kick} />}
      pile={<TdcPlays t={t} />}
      line={pileText(t, me, id => who(id).name)}
      me={me ? <TdcMe t={t} me={me} act={act} /> : <TdcWatch seats={seats} over={over} act={act} />}
      results={over && <TdcResults t={t} me={me} host={host} paid={paid} onDeal={act.deal} />}
    />
  );
}
