// The other players around the Hold'em's table: each one's pill (its bank with the crown for the biggest, what it
// just won, the button and the blinds, or out and its place), and under it, on the felt, its cards (backs, or turned
// over at the showdown) and its bet in chips, with its last move or its hand named. A seat's place keeps its
// `data-seat` and `data-bet`: the flights read where they are.
import { memo, type ReactNode } from 'react';
import { Holdem as H } from '@slopesque/engines';
import { CARD_DIRECTIONS } from '@slopesque/shared';
import { Badge, cls, cssVars } from '../../../design';
import { sameProps, seatsAround, type Late, type Seated, type WhoOf } from '../model';
import { CardBack } from '../PlayingCard';
import { KickButton, SeatPill, Seats, TableBadge } from '../SeatPill';
import { Chips, Crown, HoldemCard, PileIcon } from './Chips';
import { fmt, grouped, placeName, seatLook, sum, type HoleLook, type SeatLook } from './model';

interface HoldemSeatsProps {
  g: H.Holdem;
  /** My seat ('' : watching). */
  me: string;
  who: WhoOf;
  crown: ReadonlySet<string>;
  late: Late | null;
  /** The pot being paid: the banks without it yet. */
  pay: boolean;
  /** The hole cards just turned over (« seat:i »). */
  fresh: ReadonlySet<string>;
  onKick: () => void;
}

export function HoldemSeats({ g, me, who, crown, late, pay, fresh, onKick }: HoldemSeatsProps) {
  const others = seatsAround(g.seats, me, CARD_DIRECTIONS.holdem);
  return (
    <Seats n={others.length}>
      {others.map(s => (
        <HoldemSeat
          key={s}
          id={s}
          {...who(s)}
          {...seatLook(g, s, pay, fresh)}
          crown={crown.has(s)}
          lateSecs={late?.seat === s ? late.secs : null}
          lateVote={late?.seat === s && late.vote}
          onKick={onKick}
        />
      ))}
    </Seats>
  );
}

interface HoldemSeatProps extends Seated, SeatLook {
  id: string;
  crown: boolean;
  lateSecs: number | null;
  lateVote: boolean;
  onKick: () => void;
}

/** Another player's place: drawn again only when something of his changes. */
const HoldemSeat = memo(function HoldemSeat(props: HoldemSeatProps) {
  const { id, crown, lateSecs, lateVote, onKick, out, folded, won, place, turn, bank, dealer, blind, holes } = props;
  const { hand, actKind, actLabel, bet, name, color, hue, bot, photo } = props;
  const late = lateSecs !== null;
  return (
    <li className="hd-place">
      <SeatPill
        as="div"
        p={{ name, color, hue, bot, photo }}
        className={cls(
          'hd-seat',
          turn && 'is-turn',
          late && 'is-late',
          (folded || out) && 'is-out',
          won > 0 && 'is-winner',
        )}
        data-seat={id}
        mark={crown && <Crown />}
        sub={
          out ? (
            <span className="seat-state">{`éliminé · ${placeName(place)}`}</span>
          ) : (
            <>
              <Stack amount={bank} />
              {won > 0 && <Won amount={won} />}
            </>
          )
        }
        side={(dealer || blind) && <Position dealer={dealer} blind={blind} />}
        extra={<KickButton late={late ? { secs: lateSecs, vote: lateVote } : null} onKick={onKick} />}
      />
      <BetSpot
        seat={id}
        amount={bet}
        cards={
          holes.length > 0 && (
            <span className="hd-holes">
              <HoleCards seat={id} holes={holes} />
            </span>
          )
        }
        act={hand ? <small className="hd-hand">{hand}</small> : actKind && <Act kind={actKind} label={actLabel!} />}
      />
    </li>
  );
}, sameProps);

/** A seat's bank, with the icon of a pile of chips. */
const Stack = ({ amount }: { amount: number }) => (
  <span className="hd-stack" title="Sa banque">
    <PileIcon />
    {fmt(amount)}
  </span>
);

/** What a seat just won. */
export const Won = ({ amount }: { amount: number }) => (
  <Badge tone="custom" className="hd-won">{`+${fmt(amount)}`}</Badge>
);

/** The button (the dealer of this hand, `D`) or a blind (`PB`, `GB`), as the rules show it too. */
export const PositionMark = ({ mark, title }: { mark: string; title?: string }) => (
  <Badge tone="custom" className={cls('hd-pos', mark === 'D' && 'dealer')} title={title}>
    {mark}
  </Badge>
);

/** The button (the dealer of this hand) and the blinds. */
export const Position = ({ dealer, blind }: { dealer: boolean; blind: string | null }) => (
  <>
    {dealer && <PositionMark mark="D" title="Le bouton : le donneur de cette main" />}
    {blind && <PositionMark mark={blind} title={blind === 'PB' ? 'Petite blinde' : 'Grosse blinde'} />}
  </>
);

/** A seat's last move, on the felt by its bet (a fold in italics). */
export const Act = ({ kind, label }: { kind: H.Act; label: string }) => (
  <TableBadge className={`hd-act act-${kind}`}>{kind === 'fold' ? <i>{label}</i> : label}</TableBadge>
);

/** A seat's two cards: mine big (`pcard`), the others' small; the backs until they are turned over. */
export function HoleCards({ seat, holes, big }: { seat: string; holes: HoleLook[]; big?: boolean }) {
  return holes.map((h, i) => (
    <span
      key={h.key}
      className={cls('hd-card', big ? 'pcard' : 'mini', h.turned && 'is-turned', h.look)}
      style={cssVars({ i })}
      data-hole={`${seat}:${i}`}
      data-card={h.card?.id ?? ''}
    >
      {h.card ? <HoldemCard card={h.card} /> : <CardBack />}
    </span>
  ));
}

interface BetSpotProps {
  seat: string;
  amount: number;
  /** The chips I clicked, not yet bet (mine). */
  pending?: number[];
  className?: string;
  /** Its player's last move, or his hand named. */
  act?: ReactNode;
  /** Its player's cards, in front of him. */
  cards?: ReactNode;
}

/** A bet on the felt, under its player: its chips and the amount (mine: with the chips I clicked, not yet bet). */
export function BetSpot({ seat, amount, pending = [], className, act, cards }: BetSpotProps) {
  const more = sum(pending);
  return (
    <div className={cls('hd-bet-spot', className)} data-bet={seat}>
      {cards}
      <Chips amount={amount} />
      {more > 0 && <Chips amount={more} className="is-pending" chips={grouped(pending)} />}
      {amount + more > 0 && (
        <b>
          {amount ? fmt(amount) : ''}
          {more > 0 && <i>{`${amount ? ' + ' : '+ '}${fmt(more)}`}</i>}
        </b>
      )}
      {act}
    </div>
  );
}
