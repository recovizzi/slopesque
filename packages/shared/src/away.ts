// How long a player has been away, as the app writes it (the tooltip of the absence icon) and the server too (/hote
// refused: « L'hôte est absent depuis 2 min… »): a rounded value in one unit, never a count of minutes that grows past
// an hour (« 4320 min »). Pure (away.test.ts).
//   under 1 h   « 12 min »   (at least « 1 min »: never « 0 »)
//   under 1 d   « 5 h »      (« 5 h 20 » reads « 5 h »)
//   under 1 w   « 3 j »
//   under 30 d  « 2 sem. »
//   under 1 y   « 5 mois »   (a month is 30 days; at most « 11 mois »)
//   else        « 1 an », « 2 ans »
// Every value rounds down: the absence is at least what is written.
import { DAY, HOUR, MINUTE as MIN, PRESENCE } from './constants.js';
import type { MemberView } from './protocol/room.js';

const WEEK = 7 * DAY;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

/** `ms` of absence (a negative duration counts as none), written in its rounded unit. */
export function formatAway(ms: number) {
  const d = Math.max(0, ms);
  if (d < HOUR) return `${Math.max(1, Math.floor(d / MIN))} min`;
  if (d < DAY) return `${Math.floor(d / HOUR)} h`;
  if (d < WEEK) return `${Math.floor(d / DAY)} j`;
  if (d < MONTH) return `${Math.floor(d / WEEK)} sem.`;
  if (d < YEAR) return `${Math.min(11, Math.floor(d / MONTH))} mois`;
  const years = Math.floor(d / YEAR);
  return `${years} ${years > 1 ? 'ans' : 'an'}`;
}

/** Why /hote is refused while the host is here, or away for less than 5 min: when it will work (the absence written
 *  as the players list writes it, the wait rounded up: never come back too early). The server's refusal, and the
 *  panel's before it sends anything (openspec: update-host-command, update-chat-commands). */
export function hostStays(host: Pick<MemberView, 'presence' | 'awaySince'>, now: number) {
  const gone = formatAway(PRESENCE.goneMs);
  if (host.presence === 'here' || host.awaySince === null)
    return `L'hôte est là : tu pourras prendre sa place s'il est absent depuis ${gone}.`;
  const away = Math.max(0, now - host.awaySince),
    wait = Math.max(1, Math.ceil((PRESENCE.goneMs - away) / MIN));
  return `L'hôte est absent depuis ${formatAway(away)} : tu pourras prendre sa place dans ${wait} min.`;
}
/** The host can be taken with /hote: away for 5 min or more (`now`: the server's time), or gone from the room (not a
 *  member any more: `host` undefined). */
export const hostGone = (host: Pick<MemberView, 'presence' | 'awaySince'> | undefined, now: number) =>
  !host ||
  host.presence === 'gone' ||
  (host.presence !== 'here' && host.awaySince !== null && now - host.awaySince >= PRESENCE.goneMs);

/** An active member of a room: connected now, or last seen less than a week ago (`PRESENCE.activeMs`). The one
 *  definition of « still around », e.g. the voters a chat poll waits for (openspec: add-poll-app). `now`: the server's
 *  time. */
export const isActive = (m: Pick<MemberView, 'presence' | 'awaySince'>, now: number) =>
  m.presence === 'here' || (m.awaySince !== null && now - m.awaySince < PRESENCE.activeMs);

/** The ids of the active members among `members`. */
export const activeIds = (
  members: readonly (Pick<MemberView, 'presence' | 'awaySince'> & { id: string })[],
  now: number,
) => members.filter(m => isActive(m, now)).map(m => m.id);
