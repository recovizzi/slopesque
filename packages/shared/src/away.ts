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
import { DAY, HOUR, MINUTE as MIN } from './constants.js';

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
