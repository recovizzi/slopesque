// The other players around the Tarot's table: whose turn, the taker (and his contract), the partner once revealed,
// each one's bid while bidding, a poignée shown, a chelem announced, the tricks won (hovered: shown over the table,
// unless the host hid them), the cards left, the kick proposed.
import { memo } from 'react';
import { Tarot as TA } from '@slopesque/engines';
import { CARD_DIRECTIONS } from '@slopesque/shared';
import { cls } from '../../../design';
import { lateOf, plural, seatsAround, type Late, type Seated, type SeatLate, type WhoOf } from '../model';
import { SeatPill, Seats, TableBadge } from '../SeatPill';
import { bidName } from './model';

const { BIDS, HANDFUL_NAMES } = TA;

export function TarotSeats(props: {
  t: TA.Tarot;
  /** The table's seats in its order (the deal's, `t.seats`, starts with the first to speak: it turns each deal). */
  table: readonly string[];
  me: string;
  who: WhoOf;
  wonView: string | null;
  showTricks: boolean;
  late: Late | null;
  onKick: () => void;
}) {
  const { t, table, me, who, wonView, showTricks, late, onKick } = props,
    others = seatsAround(table, me, CARD_DIRECTIONS.tarot);
  return (
    <Seats n={others.length}>
      {others.map(id => {
        const b = t.bids[id],
          h = t.handfuls?.[id];
        return (
          <TarotSeat
            key={id}
            id={id}
            {...who(id)}
            turn={t.turn === id}
            viewed={wonView === id}
            won={t.tricks[id]?.length ?? 0}
            cards={t.hands[id]?.length ?? 0}
            showTricks={showTricks}
            taker={t.taker === id ? BIDS[t.bid!].name : null}
            partner={t.revealed && t.partner === id}
            bid={t.phase === 'bid' && b ? bidName(b) : null}
            handful={h ? HANDFUL_NAMES[h.level - 1]! : null}
            handfulCards={h?.cards.length ?? 0}
            chelem={t.chelem === id}
            {...lateOf(late, id)}
            onKick={onKick}
          />
        );
      })}
    </Seats>
  );
}

interface TarotSeatProps extends Seated, SeatLate {
  id: string;
  turn: boolean;
  viewed: boolean;
  won: number;
  cards: number;
  showTricks: boolean;
  /** The taker's contract (he is the taker). */
  taker: string | null;
  /** The partner, revealed. */
  partner: boolean;
  /** What he said (while bidding). */
  bid: string | null;
  /** The poignée he showed, and its trumps. */
  handful: string | null;
  handfulCards: number;
  chelem: boolean;
  onKick: () => void;
}

/** Another player's pill: drawn again only when something of his changes. */
const TarotSeat = memo(function TarotSeat(props: TarotSeatProps) {
  const { id, turn, viewed, won, cards, showTricks, taker, partner, bid, handful, handfulCards, chelem } = props;
  const { lateSecs, lateVote, onKick, name, color, hue, bot, photo, user } = props;
  const sub = (taker || partner || bid || handful || chelem || won > 0) && (
    <>
      {taker ? (
        <TableBadge kind="president" title={`Preneur : ${taker}`}>
          Preneur
        </TableBadge>
      ) : partner ? (
        <TableBadge kind="vice">Partenaire</TableBadge>
      ) : (
        bid && <TableBadge>{bid}</TableBadge>
      )}
      {handful && (
        <TableBadge kind="handful" title={`${handfulCards} atouts montrés`}>
          {handful}
        </TableBadge>
      )}
      {chelem && <TableBadge kind="chelem">Chelem annoncé</TableBadge>}
      {won > 0 && (
        <TableBadge
          kind="tricks"
          title={showTricks ? 'Survoler pour voir ses plis' : "Plis cachés : l'hôte a désactivé leur consultation"}
        >
          {plural(won, 'pli')}
        </TableBadge>
      )}
    </>
  );
  return (
    <SeatPill
      p={{ name, color, hue, bot, photo, user }}
      className={cls(turn && 'is-turn', viewed && 'is-viewed')}
      data-seat={id}
      data-fx-seat={user ?? undefined}
      data-won={won && showTricks ? id : undefined}
      sub={sub}
      side={
        <span className="seat-cards" title={`${cards} cartes`}>
          <b>{cards}</b>
        </span>
      }
      lateSecs={lateSecs}
      lateVote={lateVote}
      onKick={onKick}
    />
  );
});
