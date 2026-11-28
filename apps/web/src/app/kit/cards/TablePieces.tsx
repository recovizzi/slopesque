// ?kit: the card table's small pieces (features/cards/TablePieces.tsx) — the table's header with the rules' ⓘ then
// « Quitter la table » (an icon, its tooltip; the Hold'em's own), cards played on the felt, the spectator's bar (why,
// then « Prendre une place »; with its icon; a full table, in red) and, before the deal, my seat freed. Static data:
// nothing is dealt, no clock.
import { HOLDEM_LEAVE } from '../../../features/cards/holdem/HoldemMe';
import { PlayingCard } from '../../../features/cards/PlayingCard';
import { LeaveTableButton, TableCard, WatchBar } from '../../../features/cards/TablePieces';
import { TableHead } from '../../../features/cards/TableHead';
import { KitItem } from '../parts';

export const title = 'Quitter, regarder, carte posée';
export const order = 40;

const none = () => undefined;

export default function TablePiecesDemo() {
  return (
    <div className="cards-game">
      <TableHead title="Tarot à 4" info="Donne 2 · à toi de jouer" onRules={none} onLeave={none} />
      <TableHead
        title="Texas Hold'em"
        info="Main 3 · à Léa de jouer"
        onRules={none}
        onLeave={none}
        leaveTip={HOLDEM_LEAVE}
      />
      <TableHead title="Coinche" info="Tu regardes la partie : pas de bouton de sortie" onRules={none} />
      <div className="cg-table kit-table">
        <div className="kit-row">
          <KitItem label="TableCard">
            <TableCard id="12H">
              <PlayingCard value="D" suit="H" label="Dame de cœur" />
            </TableCard>
          </KitItem>
          <KitItem label="TableCard">
            <TableCard id="14S">
              <PlayingCard value="A" suit="S" label="As de pique" />
            </TableCard>
          </KitItem>
        </div>
      </div>
      <div className="cg-me">
        <WatchBar
          text="Tu regardes la partie : prends la place d'un robot, sa main et ses points deviennent les tiens."
          onJoin={none}
        />
        <WatchBar text="Tu regardes la partie. Une place se libère : elle est à toi." icon onJoin={none} />
        <WatchBar text="Tu regardes la partie. Toutes les places sont prises." label="Table complète (4/4)" icon full />
        <WatchBar>
          <LeaveTableButton when="before" onLeave={none} />
        </WatchBar>
      </div>
    </div>
  );
}
