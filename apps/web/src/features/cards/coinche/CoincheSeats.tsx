// The three other seats of the Coinche's table (my left opponent, my partner across, my right opponent): their team
// under the pill (the partner named, the opponents' colour), their word in the bidding, the taker, the belote, their
// pile of won tricks (the trick flies there; hovered when they took the last one: shown again), the kick proposed.
import { memo } from 'react';
import { Coinche as CO } from '@slopesque/engines';
import { cls } from '../../../design';
import { sameProps, type Late, type Seated, type WhoOf } from '../model';
import { CardBack } from '../PlayingCard';
import { KickButton, RoleBadge, SeatPill, Seats } from '../SeatPill';
import { Word } from './CoincheCard';
import { around, lastBy, lastWord, myTeam, pileTitle, seatTeam } from './model';

export interface CoincheSeatsProps {
  g: CO.Coinche;
  /** My seat ('' : watching). */
  me: string;
  who: WhoOf;
  late: Late | null;
  /** The pile hovered. */
  wonView: string | null;
  onKick: () => void;
}

export function CoincheSeats({ g, me, who, late, wonView, onKick }: CoincheSeatsProps) {
  const others = around(g, me).filter(s => s !== me),
    watching = myTeam(g, me) === null;
  return (
    <Seats n={others.length}>
      {others.map(s => (
        <CoincheSeat
          key={s}
          id={s}
          {...who(s)}
          {...seatTeam(g, me, s)}
          watching={watching}
          turn={g.turn === s}
          viewed={wonView === s}
          said={g.phase === 'bid' ? lastWord(g, s) : null}
          taker={g.phase !== 'bid' && g.contract?.by === s}
          belote={g.belote.by === s ? g.belote.said : 0}
          tricks={g.tricks[s]?.length ?? 0}
          last={lastBy(g) === s}
          lateSecs={late?.seat === s ? late.secs : null}
          lateVote={late?.seat === s && late.vote}
          onKick={onKick}
        />
      ))}
    </Seats>
  );
}

interface CoincheSeatProps extends Seated {
  id: string;
  /** Its team: `us` / `them` (`t0` / `t1` watching), its word (« Partenaire »…), my partner. */
  side: string;
  word: string;
  partner: boolean;
  watching: boolean;
  turn: boolean;
  viewed: boolean;
  /** What it said last (while bidding). */
  said: CO.Speech | null;
  taker: boolean;
  /** Belote (1), rebelote (2) said. */
  belote: number;
  tricks: number;
  /** It took the last trick. */
  last: boolean;
  lateSecs: number | null;
  lateVote: boolean;
  onKick: () => void;
}

/** Another player's pill: drawn again only when something of his changes. */
const CoincheSeat = memo(function CoincheSeat(props: CoincheSeatProps) {
  const { id, side, word, partner, watching, turn, viewed, said, taker, belote, tricks, last } = props;
  const { lateSecs, lateVote, onKick, name, color, hue, bot, photo } = props;
  const late = lateSecs !== null;
  const role = (
    <>
      {said ? <Word w={said} /> : taker && <RoleBadge role="president">Preneur</RoleBadge>}
      {belote > 0 && <RoleBadge className="co-belote">{belote > 1 ? 'Rebelote' : 'Belote'}</RoleBadge>}
    </>
  );
  // the team: the pill's underline (the partner also named)
  const sub =
    said || taker || belote > 0 ? role : (partner || watching) && <span className={`co-team ${side}`}>{word}</span>;
  return (
    <SeatPill
      p={{ name, color, hue, bot, photo }}
      className={cls('co-seat', `co-${side}`, turn && 'is-turn', late && 'is-late', viewed && 'is-viewed')}
      data-seat={id}
      title={`${name} · ${word}`}
      sub={sub}
      side={<TrickPile seat={id} count={tricks} last={last} />}
      extra={<KickButton late={late ? { secs: lateSecs, vote: lateVote } : null} onKick={onKick} />}
    />
  );
}, sameProps);

/** A player's pile of won tricks, on his pill: the cards fly there; hovered when he took the last trick: shown again. */
function TrickPile({ seat, count, last }: { seat: string; count: number; last: boolean }) {
  return (
    <span
      className={cls('co-pile', !count && 'is-empty', last && 'is-last')}
      data-pile-of={seat}
      data-won={last ? seat : undefined}
      title={pileTitle(count, last)}
    >
      <CardBack className="mini" />
      <b>{count}</b>
    </span>
  );
}
