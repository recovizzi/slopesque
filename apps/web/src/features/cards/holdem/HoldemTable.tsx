// The Texas Hold'em's table (openspec: card-games, Texas Hold'em): the header (whose turn, the hand, the blinds), the
// seats around with their bets on the felt, the pot and the board in the middle (the places at the game's end), the
// line under it when the cards run out, my bet on the felt, then my side — or, watching, the way to a seat. The
// flights (cards from the deck, chips to the felt, to the pot, to the winners) are holdem-anim.tsx; the server deals,
// checks every move, makes the robots play and only ever sends me my own cards.
import { CARD_GAME_NAMES } from '@slopesque/shared';
import { useMemo } from 'react';
import { Holdem as H } from '@slopesque/engines';
import { cls } from '../../../design';
import { useKeyed } from '../Hand';
import type { JoinSeats, Late, TableActions, WhoOf } from '../model';
import { TableHead } from '../TableHead';
import { HOLDEM_LEAVE, HoldemMe, HoldemWatch } from './HoldemMe';
import { Felt, HoldemResults, Pot } from './HoldemMiddle';
import { Act, BetSpot, HoldemSeats } from './HoldemSeats';
import { blinds, lastAct, leaders, pileText } from './model';

type G = H.Holdem;

interface HoldemTableProps {
  g: G;
  /** My seat ('' : watching). */
  me: string;
  host: boolean;
  who: WhoOf;
  late: Late | null;
  /** The seats still in the game, for a watcher. */
  seats: JoinSeats;
  /** The hole cards just turned over (« seat:i »): they flip. */
  fresh: ReadonlySet<string>;
  /** The showdown before the pot goes to its winners (the banks without it). */
  pay: boolean;
  act: TableActions;
}

const NO_CHIPS: number[] = [];

export function HoldemTable({ g, me, host, who, late, seats, fresh, pay, act }: HoldemTableProps) {
  const name = (s: string) => (s === me ? 'Toi' : who(s).name),
    crown = useMemo(() => leaders(g, pay), [g, pay]),
    myself = !!me && g.seats.includes(me),
    myTurn = !!H.options(g, me);
  // the chips I clicked: forgotten with the turn
  const [pending, setPending] = useKeyed(`${g.hand}:${g.turn}:${g.street}`, NO_CHIPS);
  return (
    <div className={cls('cards-game holdem', g.turn === me && 'my-turn')}>
      <TableHead
        title={CARD_GAME_NAMES.holdem}
        info={<Info g={g} me={me} name={name} />}
        start={g.startedAt}
        onRules={act.rules}
        onLeave={myself ? () => act.send('table:leave') : undefined}
        leaveTip={HOLDEM_LEAVE}
      />
      <div className={cls('cg-table hd-table', g.seats.length - (myself ? 1 : 0) >= 4 && 'is-many')}>
        <HoldemSeats g={g} me={me} who={who} crown={crown} late={late} pay={pay} fresh={fresh} onKick={act.kick} />
        <div className="cg-pile hd-middle" data-pile="">
          {!g.over && (
            <>
              <Pot g={g} pay={pay} name={name} />
              <Felt g={g} pay={pay} />
            </>
          )}
        </div>
        {(g.over || g.revealed) && <p className="cg-pile-text">{pileText(g, me, name, pay)}</p>}
        {myself && !g.over && (
          <BetSpot
            seat={me}
            amount={g.bets[me] ?? 0}
            pending={myTurn ? pending : NO_CHIPS}
            className="mine"
            act={!g.result && <MyAct g={g} me={me} />}
          />
        )}
      </div>
      <div className="cg-me" data-toast-floor="">
        {myself ? (
          <HoldemMe
            g={g}
            me={me}
            p={who(me)}
            crown={crown.has(me)}
            pay={pay}
            fresh={fresh}
            pending={pending}
            setPending={setPending}
            act={act}
          />
        ) : (
          <HoldemWatch seats={seats} act={act} />
        )}
      </div>
      {g.over && <HoldemResults g={g} me={me} host={host} who={who} onDeal={() => act.send('cards:deal')} />}
    </div>
  );
}

/** The header's line: the game over, or whose turn, the hand and the blinds (when they go up, on hover). */
function Info({ g, me, name }: { g: G; me: string; name: (s: string) => string }) {
  if (g.over) return `Partie terminée · ${g.hand} main${g.hand > 1 ? 's' : ''}`;
  const b = blinds(g);
  return (
    <>
      {g.turn === me ? (
        <>
          <b>À toi de parler</b>
          {' · main'}
        </>
      ) : g.turn ? (
        `À ${name(g.turn)} de parler · main`
      ) : (
        'Main'
      )}
      {` ${g.hand} · `}
      <span title={b.title}>{b.text}</span>
    </>
  );
}

/** My last move, by my bet. */
function MyAct({ g, me }: { g: G; me: string }) {
  const a = lastAct(g, me);
  return a && <Act kind={a.kind} label={a.label} />;
}
