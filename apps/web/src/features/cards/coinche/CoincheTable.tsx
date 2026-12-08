// La Coinche's table (openspec: card-games, Coinche): the header (the deal, the contract, whose turn), the three other
// seats (my left opponent, my partner across, my right opponent), the score of both teams in a drawer on the felt's
// edge, the middle and the line under it, my pile of won tricks, the last trick while its winner's pile is hovered;
// then my side — or, watching, the way to a seat; the deal's count in the foreground, over all of it but the header. The server deals, checks every
// card, makes the robots play and only ever sends me my own hand.
import { CARD_GAME_NAMES } from '@slopesque/shared';
import { Coinche as CO } from '@slopesque/engines';
import { cls, cssVars } from '../../../design';
import type { Late, TableActions, WhoOf } from '../model';
import { CardBack } from '../PlayingCard';
import { CardTable } from '../CardTable';
import { TableHead } from '../TableHead';
import { Contract } from './CoincheCard';
import { CoincheMe, CoincheWatch, TrumpBar } from './CoincheMe';
import { CoincheCount } from './CoincheCount';
import { CoincheMiddle, Trick } from './CoincheMiddle';
import { CoincheSeats } from './CoincheSeats';
import { DOING, lastBy, myPileTitle, myTeam, pileText, teamNames, type NextDeal } from './model';

type G = CO.Coinche;
type Name = (seat: string) => string;

interface CoincheTableProps {
  g: G;
  /** My seat ('' : watching). */
  me: string;
  host: boolean;
  who: WhoOf;
  late: Late | null;
  /** The trick just completed, still on the table (before it goes to its winner). */
  showLast: boolean;
  /** The pile hovered: the last trick shown if it is its winner's. */
  wonView: string | null;
  /** The deal's count shown in the foreground (once its last trick is gathered). */
  count: boolean;
  next: NextDeal | null;
  act: TableActions;
}

export function CoincheTable({ g, me, host, who, late, showLast, wonView, count, next, act }: CoincheTableProps) {
  const name: Name = s => (s === me ? 'Toi' : who(s).name),
    tn = teamNames(g, me, s => who(s).name),
    seated = myTeam(g, me) !== null,
    myTurn = g.turn === me;
  return (
    <CardTable
      className="coinche"
      myTurn={myTurn && g.phase !== 'done'}
      head={
        <TableHead
          title={CARD_GAME_NAMES.coinche}
          info={<Info g={g} me={me} name={name} />}
          start={g.startedAt}
          onRules={act.rules}
          onLeave={me ? act.leave : undefined}
        />
      }
      seats={
        <>
          <CoincheSeats g={g} me={me} who={who} late={late} wonView={wonView} onKick={act.kick} />
          <Board g={g} me={me} teamName={tn} />
        </>
      }
      pile={<CoincheMiddle g={g} name={name} showLast={showLast} count={count} />}
      line={pileText(g, name, showLast)}
      felt={
        <>
          {me && seated && <MyPile g={g} me={me} />}
          {wonView && wonView === lastBy(g) && (
            <div className="tricks-view co-last">
              <div className="tv-panel">
                <p className="tv-head">{`Dernier pli, remporté par ${name(wonView)}`}</p>
                <Trick g={g} plays={g.lastTrick} name={name} plain />
              </div>
            </div>
          )}
        </>
      }
      me={
        <>
          <TrumpBar g={g} name={name} />
          {me ? <CoincheMe g={g} me={me} name={name} act={act} /> : <CoincheWatch act={act} />}
        </>
      }
      results={
        g.phase === 'done' &&
        (count || !g.result) && (
          <CoincheCount
            g={g}
            me={me}
            host={host}
            who={who}
            name={name}
            teamName={tn}
            next={next}
            onNext={() => act.send('coinche:next')}
            onDeal={act.deal}
          />
        )
      }
    />
  );
}

/** The header's line: the deal, the contract once bid, whose turn. */
function Info({ g, me, name }: { g: G; me: string; name: Name }) {
  const doing = DOING[g.phase];
  return (
    <>
      {`Donne ${g.deal}`}
      {g.contract && g.phase !== 'bid' && (
        <>
          {` · ${name(g.contract.by)} : `}
          <Contract k={g.contract} />
        </>
      )}
      {g.turn &&
        (g.turn === me ? (
          <>
            {' · '}
            <b>{`à toi de ${doing}`}</b>
          </>
        ) : (
          ` · à ${name(g.turn)} de ${doing}`
        ))}
    </>
  );
}

/** The score of both teams and the target: a drawer on the felt's left edge, opened when hovered. */
function Board({ g, me, teamName: tn }: { g: G; me: string; teamName: (t: 0 | 1) => string }) {
  const them1 = myTeam(g, me) === 1;
  return (
    <div
      className="co-board"
      tabIndex={0}
      aria-label={`Score : ${tn(0)} ${g.scores[0]}, ${tn(1)} ${g.scores[1]}, partie en ${g.target}`}
    >
      <span className="co-board-tab">Score</span>
      <div className="co-board-body">
        <span className={cls('co-score', them1 ? 'them' : 'us')}>
          {`${tn(0)} `}
          <b>{g.scores[0]}</b>
        </span>
        <span className={cls('co-score', them1 ? 'us' : 'them')}>
          {`${tn(1)} `}
          <b>{g.scores[1]}</b>
        </span>
        <small>{`partie en ${g.target}`}</small>
      </div>
    </div>
  );
}

/** My own pile (the tricks I took); hovered when I took the last trick: shown again. */
function MyPile({ g, me }: { g: G; me: string }) {
  const n = g.tricks[me]?.length ?? 0,
    last = lastBy(g) === me;
  return (
    <div className={cls('won-pile', !n && 'is-empty')} data-won={last ? me : undefined} title={myPileTitle(n, last)}>
      {n > 0 && (
        <>
          {Array.from({ length: Math.min(3, n) }, (_, k) => (
            <span key={k} className="won-card" style={cssVars({ k })}>
              <CardBack />
            </span>
          ))}
          <b className="won-n">{n}</b>
        </>
      )}
    </div>
  );
}
