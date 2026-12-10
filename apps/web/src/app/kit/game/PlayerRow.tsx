// ?kit: PlayerRow — a players' list (me, host, away, aside), a ranking (rank and dot), a row to choose, a drawer's
// bare list, set closer (the role at the end, crown={false}), a Palmarès (the measure in big, its whole context under
// the name, wrapped, a long name cut, a player gone, one not ranked yet).
import { useState } from 'react';
import { Badge, Crown, IconButton, List, PlayerRow } from '../../../design';

export const title = 'PlayerRow (ligne de joueur)';
export const order = 40;
const none = () => undefined;
const NOW = Date.now();

export default function PlayerRowDemo() {
  const [to, setTo] = useState('tom');
  return (
    <div className="kit-col">
      <List>
        <PlayerRow name="Léa" hue={222} me host help="hôte" aside={<Badge tone="ok">+15</Badge>} />
        <PlayerRow
          name="Hugo"
          hue={26}
          presence={{ state: 'away', since: NOW - 7 * 60_000 }}
          help="joueur"
          aside={<IconButton icon="crown" label="Donner le rôle d'hôte" size="sm" onClick={none} />}
        />
        <PlayerRow name="Robot 1" hue={0} bot help="robot" />
      </List>
      <List variant="divided">
        {[
          ['Tom', 145, 31],
          ['Léa', 222, 24],
          ['Zoé', 275, 9],
        ].map(([n, hue, pts], i) => (
          <PlayerRow key={n} name={`${n}`} hue={+hue} mark="dot" rank={i + 1} me={i === 1} aside={`${pts}`} />
        ))}
        <PlayerRow name="Hugo" hue={26} mark="dot" rank={4} spectator aside="0" />
      </List>
      <List>
        {[
          ['tom', 'Tom', 145],
          ['zoe', 'Zoé', 275],
        ].map(([id, n, hue]) => (
          <PlayerRow key={id} name={`${n}`} hue={+hue} selected={to === id} onClick={() => setTo(`${id}`)} />
        ))}
        <PlayerRow name="Léa" hue={222} me disabled tooltip="Pas soi-même" onClick={none} />
      </List>
      <List variant="bare" className="kit-close">
        <PlayerRow
          name="Léa"
          hue={222}
          me
          host
          crown={false}
          aside={
            <>
              <Crown size="sm" aria-hidden />
              hôte
            </>
          }
        />
        <PlayerRow name="Tom" hue={145} aside="membre" />
      </List>
      <List as="ol" variant="bare" className="kit-close">
        <PlayerRow
          name="Léa"
          hue={222}
          tint
          mark="dot"
          rank={1}
          help="7 / 12 tours · 58 % · 2 perfects · moy. 81,4 · aujourd'hui"
          figure="7"
        />
        <PlayerRow
          name="Maximilien-Alexandre de la Tour"
          hue={26}
          mark="dot"
          rank={2}
          departed
          help="4 / 9 tours · 44 % · 0 perfect · moy. 101 · il y a 3 j"
          figure="4"
        />
        <PlayerRow name="Zoé" hue={275} mark="dot" rank="–" help="1 / 2 tours · 50 % · il y a 3 j" figure="1" />
      </List>
    </div>
  );
}
