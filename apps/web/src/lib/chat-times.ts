// The chat's times (openspec: add-message-times), without React or the DOM (chat-times.test.ts): which period a line
// belongs to (the separators: « Aujourd'hui », « Hier », « La semaine dernière », « Le mois dernier »), and which
// player's messages show their time — the last of each group (the same player, each less than 5 min after the
// previous one, within one period).
import { daysBetween } from './moments';

/** Under this gap (ms) after the previous one, a message of the same player joins its group. */
export const GROUP_GAP = 5 * 60_000;

export type Period = 'today' | 'yesterday' | 'lastWeek' | 'lastMonth';
export const PERIOD_LABELS: Record<Period, string> = {
  today: "Aujourd'hui",
  yesterday: 'Hier',
  lastWeek: 'La semaine dernière',
  lastMonth: 'Le mois dernier',
};

/** The period of a line sent at `at`, seen at `now` (calendar days, local time): 0 days (or a later day: a clock
 *  behind) today, 1 yesterday, 2 to 7 last week, 8 and more last month (the chat keeps 30 days: nothing older). */
export function periodOf(at: number, now: number): Period {
  const d = daysBetween(at, now);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d <= 7 ? 'lastWeek' : 'lastMonth';
}

/** A line of the chat as these rules see it: when it was sent, and its player (null: not a player's message — a line
 *  of the room, a vote, a poll, a change of social credit; it has no time and breaks a group). */
export interface TimedLine {
  at: number;
  author: string | null;
}
/** What a line shows besides itself: the separator before it (its period, when it starts one), its time under it. */
export interface LineMarks {
  separator: Period | null;
  time: boolean;
}

/** The marks of the lines shown, in their order (oldest first), seen at `now`. */
export function markLines(lines: readonly TimedLine[], now: number): LineMarks[] {
  const periods = lines.map(l => periodOf(l.at, now));
  const separator = (i: number) => (i === 0 || periods[i] !== periods[i - 1] ? periods[i] : null);
  /** Line i continues the group of line i - 1. */
  const joins = (i: number) => {
    const l = lines[i],
      prev = lines[i - 1];
    return (
      !!l &&
      !!prev &&
      l.author !== null &&
      l.author === prev.author &&
      l.at - prev.at < GROUP_GAP &&
      separator(i) === null
    );
  };
  return lines.map((l, i) => ({ separator: separator(i), time: l.author !== null && !joins(i + 1) }));
}
