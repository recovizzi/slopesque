// A player's absence (`.presence`), after the name: the window or the extension closed. A moon with the rounded
// duration (« 40 min », « 5 h », « 3 j », « 2 sem. »: lib/away.ts) in the library's tooltip (`data-tip`, shown by
// HoverTip on hover and on keyboard focus: it takes the focus), the same text its label for screen readers (an image
// named « Absence : 5 h »); from 5 min on, the moon and its z (`.gone`, in --presence-gone), and the host's tooltip adds
// that /hote then gives the role without a vote. Nothing while the player is here. Drawn again every 30 s while away.
// It comes with the space before it (it follows a name).
//   state     the member's presence (MemberView.presence): 'here' shows nothing
//   since     when the absence started (MemberView.awaySince, ms); null shows nothing
//   host      the player is the host (the tooltip's hint)
// The other attributes go to the <span>. CSS custom property: --presence-gone (a token: the colour from 5 min on).
// Class: .presence (read by the e2e), .away / .gone. Sheet: presence.css. Moved from the chat (PresenceIcon).
import type { Presence as PresenceState } from '@slopesque/shared';
import type { ComponentProps } from 'react';
import { formatAway } from '../../lib/away';
import { useNow } from '../clock';
import { cls } from '../cls';
import { Icon } from '../primitives/Icon';

/** What PlayerName shows of an absence. */
export interface PresenceInfo {
  state: PresenceState;
  since: number | null;
}

export interface PresenceProps extends Omit<ComponentProps<'span'>, 'children'>, PresenceInfo {
  host?: boolean;
}

/** The rounded duration since `since` (lib/away.ts), and whether it is long (5 min or more). */
export function awayFor(since: number, now: number) {
  return { text: formatAway(now - since), gone: now - since >= 5 * 60_000 };
}

export function Presence({ state, since, host, className, ...rest }: PresenceProps) {
  const now = useNow(30_000, state !== 'here');
  if (state === 'here' || since === null) return null;
  const { text, gone } = awayFor(since, now);
  const tip = `Absence : ${text}${gone && host ? " · /hote donne le rôle d'hôte sans vote" : ''}`;
  return (
    <>
      {' '}
      <span
        className={cls('presence', gone ? 'gone' : 'away', className)}
        role="img"
        aria-label={tip}
        data-tip={tip}
        tabIndex={0}
        {...rest}
      >
        <Icon name={gone ? 'gone' : 'away'} />
      </span>
    </>
  );
}
