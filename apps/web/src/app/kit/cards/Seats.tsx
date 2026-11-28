// ?kit: the seats around the table (features/cards/SeatPill.tsx) — a player whose turn it is, his role and his cards;
// a robot that passed; a player a robot replaced, out of the round; a player late (« Exclure ? »), then the vote
// running; the crown of the Hold'em's biggest bank; the roles' badges. Static data: nothing is dealt.
import { hueColor } from '@slopesque/engines';
import type { ReactNode } from 'react';
import { Crown } from '../../../features/cards/holdem/Chips';
import { ROBOT_COLOR, type Seated } from '../../../features/cards/model';
import { CardBack } from '../../../features/cards/PlayingCard';
import { KickButton, SeatPill, Seats, TableBadge } from '../../../features/cards/SeatPill';

export const title = 'Places';
export const order = 30;

const player = (name: string, hue: number): Seated => ({ name, hue, color: hueColor(hue), bot: false, photo: null });
const ROBOT: Seated = { name: 'Biscotte', hue: null, color: ROBOT_COLOR, bot: true, photo: null };
const none = () => undefined;

const Count = ({ n }: { n: number }) => (
  <span className="seat-cards" title={`${n} cartes`}>
    <CardBack className="mini" />
    <b>{n}</b>
  </span>
);
const State = ({ children }: { children: ReactNode }) => <span className="seat-state">{children}</span>;

export default function SeatsDemo() {
  return (
    <div className="cards-game">
      <div className="cg-table kit-table">
        <Seats n={4}>
          <SeatPill
            p={player('Léa', 222)}
            className="is-turn"
            sub={<TableBadge kind="president">Président</TableBadge>}
            side={<Count n={7} />}
          />
          <SeatPill p={ROBOT} className="has-passed" sub={<State>passe</State>} side={<Count n={5} />} />
          <SeatPill
            p={{ ...player('Tom', 12), bot: true }}
            className="is-out"
            sub={<State>a fini</State>}
            side={<Count n={0} />}
          />
          <SeatPill
            p={player('Zoé', 140)}
            className="is-late"
            side={<Count n={9} />}
            extra={<KickButton late={{ secs: 34, vote: false }} onKick={none} />}
          />
        </Seats>
        <Seats n={2}>
          <SeatPill
            p={player('Max', 280)}
            mark={<Crown />}
            sub={<TableBadge kind="vice">Vice-président</TableBadge>}
            extra={<KickButton late={{ secs: 52, vote: true }} onKick={none} />}
          />
          <SeatPill p={player('Inès', 330)} sub={<TableBadge kind="tdc">Trou du cul</TableBadge>} />
        </Seats>
      </div>
    </div>
  );
}
