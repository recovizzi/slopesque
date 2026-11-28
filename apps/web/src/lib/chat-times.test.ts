// The chat's periods and groups (chat-times.ts, openspec: add-message-times), at their boundaries: exactly 5 min,
// midnight, the edge of the week. Local dates (the tests hold in any time zone).
import { describe, expect, test } from 'vitest';
import { GROUP_GAP, markLines, PERIOD_LABELS, periodOf, type TimedLine } from './chat-times';

const at = (d: number, h = 0, m = 0, s = 0) => new Date(2026, 10, d, h, m, s).getTime();
const NOW = at(28, 15, 0); // Saturday 28 November 2026, 15:00
const line = (author: string | null, when: number): TimedLine => ({ author, at: when });
const times = (lines: TimedLine[], now = NOW) => markLines(lines, now).map(m => m.time);
const separators = (lines: TimedLine[], now = NOW) => markLines(lines, now).map(m => m.separator);

describe('periodOf', () => {
  test('today, from midnight', () => {
    expect(periodOf(at(28, 0, 0, 0), NOW)).toBe('today');
    expect(periodOf(NOW, NOW)).toBe('today');
  });
  test('a moment later than now (a clock behind): today', () => {
    expect(periodOf(at(29, 1), NOW)).toBe('today');
  });
  test('midnight: 23:59:59 the day before is yesterday', () => {
    expect(periodOf(at(27, 23, 59, 59), NOW)).toBe('yesterday');
    expect(periodOf(at(27, 0, 0, 0), NOW)).toBe('yesterday');
  });
  test('2 to 7 calendar days: last week', () => {
    expect(periodOf(at(26, 23, 59), NOW)).toBe('lastWeek');
    expect(periodOf(at(21, 0, 0), NOW)).toBe('lastWeek');
  });
  test('the edge of the week: 8 days and more, last month', () => {
    expect(periodOf(at(20, 23, 59, 59), NOW)).toBe('lastMonth');
    expect(periodOf(at(1), NOW)).toBe('lastMonth');
    expect(periodOf(new Date(2026, 9, 1).getTime(), NOW)).toBe('lastMonth'); // older than kept: still the last label
  });
  test('the labels', () => {
    expect(Object.values(PERIOD_LABELS)).toEqual(["Aujourd'hui", 'Hier', 'La semaine dernière', 'Le mois dernier']);
  });
});

describe('markLines: groups', () => {
  test('consecutive messages of one player within 5 min: one time, under the last', () => {
    expect(times([line('léa', at(28, 14, 30)), line('léa', at(28, 14, 32)), line('léa', at(28, 14, 34))])).toEqual([
      false,
      false,
      true,
    ]);
  });
  test('a chain: each one less than 5 min after the previous one, 8 min in all', () => {
    expect(times([line('léa', at(28, 14, 30)), line('léa', at(28, 14, 34)), line('léa', at(28, 14, 38))])).toEqual([
      false,
      false,
      true,
    ]);
  });
  test('exactly 5 min: a new group; a millisecond less: the same', () => {
    const t = at(28, 14, 30);
    expect(times([line('léa', t), line('léa', t + GROUP_GAP)])).toEqual([true, true]);
    expect(times([line('léa', t), line('léa', t + GROUP_GAP - 1)])).toEqual([false, true]);
  });
  test('another player starts a new group', () => {
    expect(times([line('léa', at(28, 14, 30)), line('hugo', at(28, 14, 31)), line('léa', at(28, 14, 32))])).toEqual([
      true,
      true,
      true,
    ]);
  });
  test('a line of the room (no author) has no time and breaks the group', () => {
    expect(times([line('léa', at(28, 14, 30)), line(null, at(28, 14, 31)), line('léa', at(28, 14, 32))])).toEqual([
      true,
      false,
      true,
    ]);
  });
  test('midnight: 23:59 and 00:00 are two groups, each under its separator', () => {
    const lines = [line('léa', at(27, 23, 59)), line('léa', at(28, 0, 0))];
    expect(times(lines)).toEqual([true, true]);
    expect(separators(lines)).toEqual(['yesterday', 'today']);
  });
  test('two days of last week, 2 min apart across their midnight: one group (one period, no separator)', () => {
    const lines = [line('léa', at(24, 23, 59)), line('léa', at(25, 0, 1))];
    expect(times(lines)).toEqual([false, true]);
    expect(separators(lines)).toEqual(['lastWeek', null]);
  });
  test('no lines, no marks', () => {
    expect(markLines([], NOW)).toEqual([]);
  });
});

describe('markLines: separators', () => {
  test('only today: one separator, before the first line', () => {
    expect(separators([line(null, at(28, 9)), line('léa', at(28, 9, 1)), line('hugo', at(28, 14))])).toEqual([
      'today',
      null,
      null,
    ]);
  });
  test('each period once, before its first line', () => {
    const lines = [
      line('léa', at(2, 10)),
      line('léa', at(20, 23, 59)),
      line('hugo', at(21, 0, 0)),
      line(null, at(26, 8)),
      line('hugo', at(27, 20)),
      line('léa', at(27, 21)),
      line('léa', at(28, 8)),
    ];
    expect(separators(lines)).toEqual(['lastMonth', null, 'lastWeek', null, 'yesterday', null, 'today']);
  });
  test('at midnight the same lines move up a period', () => {
    const lines = [line('léa', at(28, 23, 58))];
    expect(separators(lines, at(28, 23, 59))).toEqual(['today']);
    expect(separators(lines, at(29, 0, 0))).toEqual(['yesterday']);
  });
});
