// A player's row in a list (`.player-row`, a ListRow in a List): the rank, the avatar (or a dot of the player's
// colour), the name with its marks (PlayerName), a line under it, and what goes at the end (a score, a badge, the
// host's « donner l'hôte »), then the measure in big figures. The players' list, the ranking and the Palmarès build
// on it.
//   name, hue, photo                   the player (Avatar; the hue gives --c)
//   me, host, presence, spectator, departed, bot, crown   PlayerName's marks (`me` also tints the row: .is-me; `bot`:
//              the robot's avatar; `crown` false: the host's crown not after the name)
//   tint       my row tinted (.is-me) without « (toi) »: a ranking, where the tint alone says which row is mine
//   mark       'avatar' (the default) or 'dot' (a ranking's coloured dot)
//   rank       before the mark (1, 2…: .player-row-rank, right-aligned in tabular figures)
//   help       under the name (ListRow's help: small, whole, wrapped on as many lines as it needs: a ranking's
//              context)
//   aside      at the end (ListRow's aside)
//   figure     the last thing at the end, in big tabular figures (.player-row-figure): a ranking's measure
//   selected, current, onClick, disabled, tooltip, className   ListRow's (a row to choose, controlled by its parent)
// CSS custom properties: none of its own (the Avatar's and the Dot's --c; the List's --list-row-* reach its rows).
// Sheet: player-row.css.
import type { ReactNode } from 'react';
import { cls } from '../cls';
import { ListRow } from '../composites/List';
import { Avatar, colorOf } from '../primitives/Avatar';
import { Dot } from '../primitives/Dot';
import { PlayerName, type PlayerNameProps } from './PlayerName';

export interface PlayerRowProps extends Pick<
  PlayerNameProps,
  'me' | 'host' | 'presence' | 'spectator' | 'departed' | 'bot' | 'crown'
> {
  name: string;
  hue: number;
  photo?: string | null;
  tint?: boolean;
  mark?: 'avatar' | 'dot';
  rank?: ReactNode;
  help?: ReactNode;
  aside?: ReactNode;
  figure?: ReactNode;
  selected?: boolean;
  current?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  tooltip?: string;
  className?: string;
}

export function PlayerRow({
  name,
  hue,
  photo,
  mark = 'avatar',
  rank,
  me,
  tint,
  host,
  presence,
  spectator,
  departed,
  bot,
  crown,
  aside,
  figure,
  className,
  ...row
}: PlayerRowProps) {
  const face =
    mark === 'dot' ? <Dot color={colorOf(hue)} /> : <Avatar name={name} hue={hue} photo={photo} robot={bot} />;
  return (
    <ListRow
      {...row}
      className={cls('player-row', (me || tint) && 'is-me', className)}
      aside={
        figure !== undefined ? (
          <>
            {aside}
            <span className="player-row-figure">{figure}</span>
          </>
        ) : (
          aside
        )
      }
      media={
        rank !== undefined ? (
          <>
            <span className="player-row-rank">{rank}</span>
            {face}
          </>
        ) : (
          face
        )
      }
      title={
        <PlayerName
          name={name}
          me={me}
          host={host}
          presence={presence}
          spectator={spectator}
          departed={departed}
          bot={bot}
          crown={crown}
        />
      }
    />
  );
}
