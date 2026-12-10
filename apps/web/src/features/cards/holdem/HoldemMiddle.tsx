// The middle of the Hold'em's table: the pot in chips (after the showdown, the pots and who took them), the deck the
// cards come from and the board (its empty places printed on the felt; at the showdown the winning cards brought
// forward). The pot and the deck keep `data-pot` and `data-deck`: the flights go from and to them.
import { Holdem as H } from '@slopesque/engines';
import { Stack, cls, cssVars } from '../../../design';
import { CardBack } from '../faces';
import { TableCard } from '../TablePieces';
import { Chips } from './Chips';
import { HoldemCard } from './HoldemCard';
import { fmt } from '../model';
import { boardBest, potName, potState, sidePots } from './model';

type G = H.Holdem;

/** The pot, in chips: what the past rounds collected (the bets of this round are still in front of the players);
 *  after the payment, the pots and who took them. */
export function Pot({ g, pay, name }: { g: G; pay: boolean; name: (seat: string) => string }) {
  if (g.street === 'showdown' && g.result && !pay) {
    const aw = g.result.awards;
    return (
      <div className="hd-pot" data-pot="">
        <Stack as="ul" gap={1} className="hd-awards">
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
        </Stack>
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
