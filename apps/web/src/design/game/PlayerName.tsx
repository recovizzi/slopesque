// A player's name (`.player-name`, a block: in a row, a cell, a pill), cut with « … » when the room is short, and its
// marks after it: « (toi) » for me, the absence (Presence), the host's crown (Crown), « (spectateur) », « (parti) »,
// the robot's icon (a name inside a sentence is a Who). The name itself is given
// (« Toi » or not is the caller's choice: app/players.ts's usePlayers().name gives it); its weight and colour are the
// ones around it.
//   name        the name
//   me          « (toi) » after it
//   host        the crown after it (and the absence's tooltip says /hote)
//   crown       false: no crown after the host's name (a row that says the role elsewhere: the players' list)
//   presence    { state, since } (MemberView's presence and awaySince): the moon while away
//   spectator   « (spectateur) » after it
//   departed    « (parti) » after it: no longer in the room (a ranking that keeps the players gone)
//   bot         a robot plays (the robot's icon after it)
// The other attributes go to the <span> (`className` to place it, `title`, `data-*`). No CSS custom property.
// The name alone is cut (`.player-name-text`): its marks keep their place after it, so the absence's icon stays visible
// whatever the name's length. Sheet: player-name.css. The marks in <i> are muted and smaller, as the chat's and the ranking's were.
import type { ComponentProps, ReactNode } from 'react';
import { cls } from '../cls';
import { Crown } from '../primitives/Crown';
import { Icon } from '../primitives/Icon';
import { Presence, type PresenceInfo } from './Presence';

export interface PlayerNameProps extends Omit<ComponentProps<'span'>, 'children'> {
  name: ReactNode;
  me?: boolean;
  host?: boolean;
  presence?: PresenceInfo;
  spectator?: boolean;
  departed?: boolean;
  bot?: boolean;
  crown?: boolean;
}

const BOT_TITLE = 'Un robot joue cette place';

export function PlayerName(props: PlayerNameProps) {
  const { name, me, host, presence, spectator, departed, bot, crown = true, className, ...rest } = props;
  return (
    <span className={cls('player-name', className)} {...rest}>
      <span className="player-name-text">{name}</span>
      {me && (
        <>
          {' '}
          <i>(toi)</i>
        </>
      )}
      {presence && <Presence state={presence.state} since={presence.since} host={host} />}
      {host && crown && (
        <>
          {' '}
          <Crown />
        </>
      )}
      {spectator && (
        <>
          {' '}
          <i>(spectateur)</i>
        </>
      )}
      {departed && (
        <>
          {' '}
          <i>(parti)</i>
        </>
      )}
      {bot && (
        <>
          {' '}
          <span className="player-name-bot" role="img" aria-label="Robot" title={BOT_TITLE}>
            <Icon name="bot" />
          </span>
        </>
      )}
    </span>
  );
}
