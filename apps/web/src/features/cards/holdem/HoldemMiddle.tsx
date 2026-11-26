// The middle of the Hold'em's table: the pot in chips (after the showdown, the pots and who took them), the deck the
// cards come from and the board (its empty places printed on the felt; at the showdown the winning cards brought
// forward); at the game's end, the places and their points. The pot and the deck keep `data-pot` and `data-deck`:
// the flights go from and to them.
import type { CSSProperties } from 'react';
import { Holdem as H } from '@slopesque/engines';
import { Button, cls, Dot, Note } from '../../../design';
import type { WhoOf } from '../model';
import { CardBack } from '../PlayingCard';
import { SeatLabel } from '../SeatPill';
import { Chips, HoldemCard } from './Chips';
import { boardBest, byPlace, fmt, potName, potState, sidePots } from './model';

type G = H.Holdem;

/** The pot, in chips: what the past rounds collected (the bets of this round are still in front of the players);
 *  after the payment, the pots and who took them. */
export function Pot({ g, pay, name }: { g: G; pay: boolean; name: (seat: string) => string }) {
  if (g.street === 'showdown' && g.result && !pay) {
    const aw = g.result.awards;
    return (
      <div className="hd-pot" data-pot="">
        <ul className="hd-awards">
          {aw.map(a => (
            <li key={a.side}>
              <b>{fmt(a.amount)}</b>
              {aw.length > 1 && (
                <>
                  {' '}
                  <small>{potName(a.side, aw.length)}</small>
                </>
              )}
              {' → '}
              <b>{a.winners.map(name).join(' et ')}</b>
              {a.winners.length > 1 && ' (partagé)'}
              {a.hand && ` · ${a.hand}`}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  const p = potState(g, pay);
  return (
    <div className="hd-pot" data-pot="" title="Les mises des tours précédents">
      <Chips amount={p.chips} />
      <span className="hd-pot-n">
        {'Pot '}
        <b>{fmt(p.total)}</b>
        {p.side > 0 && (
          <>
            {' '}
            <small>{sidePots(p.side)}</small>
          </>
        )}
      </span>
    </div>
  );
}

/** The deck (three backs) and the board: five places, the cards dealt so far. */
export function Felt({ g, pay }: { g: G; pay: boolean }) {
  const best = boardBest(g, pay);
  return (
    <div className="hd-felt">
      <div className="hd-deck" data-deck="" title="Le paquet">
        {[0, 1, 2].map(k => (
          <span key={k} className="hd-deck-card" style={{ '--k': k } as CSSProperties}>
            <CardBack />
          </span>
        ))}
      </div>
      <div className="hd-board" title="Les cartes communes : chacun les utilise avec ses deux cartes">
        {Array.from({ length: 5 }, (_, i) => {
          const cd = g.board[i];
          if (!cd) return <span key={`slot-${i}`} className="hd-slot" aria-hidden="true" />;
          return (
            // a new element each hand: the flight hides it, then turns it over
            <span
              key={`${g.startedAt}-${g.hand}-${cd.id}`}
              className={cls('pcard hd-card on-table', best && (best.has(cd.id) ? 'is-best' : 'is-dim'))}
              data-card={cd.id}
            >
              <HoldemCard card={cd} />
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** The game's end: the places, each one's points (the robots: none); the host starts the next game. */
export function HoldemResults(props: { g: G; me: string; host: boolean; who: WhoOf; onDeal: () => void }) {
  const { g, me, host, who, onDeal } = props,
    name = (s: string) => (s === me ? 'Toi' : who(s).name),
    order = byPlace(g);
  return (
    <div className="cg-results hd-results">
      <h3>{`${order[0] === me ? 'Tu gagnes' : `${name(order[0]!)} gagne`} la partie`}</h3>
      <ol>
        {order.map(s => {
          const p = who(s);
          return (
            <li key={s} className={p.bot ? 'is-bot' : undefined}>
              <span className="rank-n">{g.places[s]}</span>
              <Dot color={p.color} />
              <SeatLabel p={{ ...p, name: name(s) }} className="res-name" />
              <span className="pts" title={p.bot ? 'Un robot : pas de points' : undefined}>
                {p.bot ? '—' : `+${H.placePoints(g.places[s] ?? g.seats.length, g.seats.length)}`}
              </span>
            </li>
          );
        })}
      </ol>
      {host ? (
        <Button data-action="cards-deal" onClick={onDeal}>
          Nouvelle partie
        </Button>
      ) : (
        <Note>L'hôte lance la partie suivante.</Note>
      )}
    </div>
  );
}
