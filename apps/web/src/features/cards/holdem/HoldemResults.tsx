// The Hold'em's results over the table at the game's end: who won and in how many hands, the places, each one's
// points (a robot's icon and none); the host starts the next game.
import { Holdem as H } from '@slopesque/engines';
import { HostNext, ResultsPanel, ResultSteps, ScoreRow } from '../../../design';
import type { WhoOf } from '../model';
import { SeatLabel } from '../SeatPill';
import { TableResults } from '../TableResults';
import { byPlace } from './model';
import { holdemOutcome, holdemSteps, holdemTitle } from './results';

type G = H.Holdem;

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
