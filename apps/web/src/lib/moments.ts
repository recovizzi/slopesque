// Moments as the panel writes them (a message's time), without React or the DOM (moments.test.ts): in the player's
// time zone (the browser's), in French. A duration is lib/time.ts's.

const CLOCK = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }),
  FULL = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeStyle: 'short' });

/** « 14:32 ». */
export const clockTime = (at: number) => CLOCK.format(at);
/** « samedi 28 novembre 2026 à 14:32 ». */
export const fullDateTime = (at: number) => FULL.format(at);

/** Midnight of the day of `at` (local time). */
export function startOfDay(at: number) {
  const d = new Date(at);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Whole minutes left until `until` (ms), at least 1 while some time is left; 0 once over. */
export const minutesLeft = (until: number, now: number) => (until <= now ? 0 : Math.ceil((until - now) / 60_000));

/** Calendar days from the day of `at` to the day of `now` (local time): 0 the same day, 1 the day before, negative for
 *  a later day. A day of 23 or 25 hours (a change of summer time) still counts as one. */
export const daysBetween = (at: number, now: number) => Math.round((startOfDay(now) - startOfDay(at)) / 86_400_000);
