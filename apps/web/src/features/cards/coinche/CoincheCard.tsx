// La Coinche's small pieces: a card (the trumps bordered with gold — a suit's contract only: at « tout atout » all
// are, at « sans atout » none), a trump in short (the suit's sign, or « SA » / « TA » as a badge), a contract
// (« 100 ♥ coinché »), a seat's word in the bidding, a team's badge.
import { memo, type ReactNode } from 'react';
import { Coinche as CO } from '@slopesque/engines';
import { Badge, cls } from '../../../design';
import { PlayingCard } from '../PlayingCard';
import { TableBadge } from '../SeatPill';
import { multWord, redSign, valueName } from './model';

type Trump = CO.Trump;

export const CoincheCard = memo(
  function CoincheCard({ card, trump, className }: { card: CO.CCard; trump?: Trump | null; className?: string }) {
    return (
      <PlayingCard
        value={CO.rankLabel(card.r)}
        suit={card.s}
        label={CO.cardName(card)}
        className={cls(className, !!trump && CO.isSuit(trump) && card.s === trump && 'is-trump')}
      />
    );
  },
  (a, b) => a.card.id === b.card.id && a.trump === b.trump && a.className === b.className,
);

/** A trump in short: the suit's sign, or « SA » / « TA » as a badge. */
export const Sign = ({ suit }: { suit: Trump }) =>
  CO.isSuit(suit) ? (
    <span className={cls('co-suit', redSign(suit) && 'red')}>{CO.SUIT_SIGN[suit]}</span>
  ) : (
    <span className={`co-suit co-${suit.toLowerCase()}`} title={CO.TRUMP_NAME[suit]}>
      {suit}
    </span>
  );

/** A contract: its value, its trump, coinched or not. */
export function Contract({ k }: { k: { value: number; suit: Trump; mult: number } }) {
  const mult = multWord(k.mult);
  return (
    <>
      {`${valueName(k.value)} `}
      <Sign suit={k.suit} />
      {mult && (
        <>
          {' '}
          <b className="co-mult">{mult}</b>
        </>
      )}
    </>
  );
}

/** A word of the bidding, as a pill: a bid (on paper), a pass (in italics), a coinche (in red). */
export const Say = ({ kind = 'bid', children }: { kind?: 'bid' | 'pass' | 'coinche'; children: ReactNode }) => (
  <TableBadge className={cls('co-say', kind !== 'bid' && kind)}>
    {kind === 'pass' ? <i>{children}</i> : children}
  </TableBadge>
);

/** A seat's last word in the bidding: a bid, a pass, a coinche. */
export function Word({ w }: { w: CO.Speech }) {
  if (w.kind === 'bid')
    return (
      <Say>
        {`${valueName(w.value)} `}
        <Sign suit={w.suit} />
      </Say>
    );
  if (w.kind === 'pass') return <Say kind="pass">Passe</Say>;
  return <Say kind="coinche">{w.kind === 'coinche' ? 'Coinche !' : 'Surcoinche !'}</Say>;
}

/** A team's badge (`us`: mine, green; `them`: the opponents', orange; `t0` / `t1`: watching; none: neutral). */
export const TeamBadge = ({ side, children }: { side?: string; children: ReactNode }) => (
  <Badge tone="custom" size="xs" className={cls('co-team', side)}>
    {children}
  </Badge>
);
