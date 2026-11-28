// The middle of the Hold'em's table: the pot in chips (after the showdown, the pots and who took them), the deck the
// cards come from and the board (its empty places printed on the felt; at the showdown the winning cards brought
// forward); at the game's end, over the table, the places and their points. The pot and the deck keep `data-pot` and `data-deck`:
// the flights go from and to them.
import { Holdem as H } from '@slopesque/engines';
import { cls, cssVars, HostNext, ResultsPanel, ResultSteps, ScoreRow } from '../../../design';
import type { WhoOf } from '../model';
import { CardBack } from '../PlayingCard';
import { SeatLabel } from '../SeatPill';
import { TableCard } from '../TablePieces';
import { TableResults } from '../TableResults';
import { Chips, HoldemCard } from './Chips';
import { boardBest, byPlace, fmt, potName, potState, sidePots } from './model';
import { holdemOutcome, holdemSteps, holdemTitle } from './results';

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
          <span key={k} className="hd-deck-card" style={cssVars({ k })}>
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
            <TableCard
              key={`${g.startedAt}-${g.hand}-${cd.id}`}
              id={cd.id}
              className={cls('hd-card', best && (best.has(cd.id) ? 'is-best' : 'is-dim'))}
            >
              <HoldemCard card={cd} />
            </TableCard>
          );
        })}
      </div>
    </div>
  );
}

/** The game's end over the table: who won and in how many hands, the places, each one's points (a robot's icon and
 *  none); the host starts the next game. */
export function HoldemResults(props: { g: G; me: string; host: boolean; who: WhoOf; onDeal: () => void }) {
  const { g, me, host, who, onDeal } = props,
    name = (s: string) => (s === me ? 'Toi' : who(s).name),
    order = byPlace(g);
  return (
    <TableResults label="Fin de la partie">
      <ResultsPanel
        className="cg-results hd-results"
        title={holdemTitle(g, me, name)}
        outcome={holdemOutcome(g)}
        breakdown={<ResultSteps steps={holdemSteps(order.some(s => who(s).bot))} />}
        footer={
          <HostNext
            host={host}
            onNext={onDeal}
            label="Nouvelle partie"
            waiting="L'hôte lance la partie suivante."
            action="cards-deal"
          />
        }
      >
        {order.map(s => {
          const p = who(s);
          return (
            <ScoreRow
              key={s}
              rank={g.places[s] ?? ''}
              color={p.color}
              who={<SeatLabel p={{ ...p, name: name(s) }} />}
              bot={p.bot}
              points={p.bot ? null : H.placePoints(g.places[s] ?? g.seats.length, g.seats.length)}
            />
          );
        })}
      </ResultsPanel>
    </TableResults>
  );
}
