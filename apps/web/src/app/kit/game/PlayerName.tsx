// ?kit: PlayerName and its marks (« (toi) », host, absence, spectator, robot), cut with « … »; Presence alone.
import { KitItem } from '../parts';
import { PlayerName, Presence } from '../../../design';

export const title = 'PlayerName, Presence';
export const order = 30;
const NOW = Date.now();

export default function PlayerNameDemo() {
  return (
    <>
      <div className="kit-row">
        <KitItem label="nom">
          <PlayerName name="Léa" />
        </KitItem>
        <KitItem label="me">
          <PlayerName name="Léa" me />
        </KitItem>
        <KitItem label="host">
          <PlayerName name="Tom" host />
        </KitItem>
        <KitItem label="spectator">
          <PlayerName name="Zoé" spectator />
        </KitItem>
        <KitItem label="bot">
          <PlayerName name="Robot 2" bot />
        </KitItem>
        <KitItem label="absent 3 min">
          <PlayerName name="Hugo" presence={{ state: 'away', since: NOW - 3 * 60_000 }} />
        </KitItem>
        <KitItem label="absent 12 min, hôte">
          <PlayerName name="Léa" host presence={{ state: 'gone', since: NOW - 12 * 60_000 }} />
        </KitItem>
      </div>
      <div className="kit-row">
        <KitItem label="coupé « … »">
          <span className="kit-narrow">
            <PlayerName name="Maximilien-Alexandre" me host />
          </span>
        </KitItem>
        <KitItem label="coupé, absent depuis 3 j : l'icône reste">
          <span className="kit-narrow">
            <PlayerName name="WWWWWWWWWWWWWWWWWWWW" presence={{ state: 'gone', since: NOW - 3 * 86_400_000 }} />
          </span>
        </KitItem>
        <KitItem label="Presence seule">
          <span>
            Hugo
            <Presence state="away" since={NOW - 60_000} />
          </span>
        </KitItem>
      </div>
    </>
  );
}
