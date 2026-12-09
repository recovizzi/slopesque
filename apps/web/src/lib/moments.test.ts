// A message's time and its full date (moments.ts), and the calendar days between two moments, in the local time zone
// (the dates are built with local constructors: the tests hold in any zone).
import { describe, expect, test } from 'vitest';
import { clockTime, daysBetween, fullDateTime, minutesLeft, startOfDay } from './moments';

const at = (d: number, h = 0, m = 0, s = 0, month = 10) => new Date(2026, month, d, h, m, s).getTime();

describe('clockTime, fullDateTime', () => {
  test('hours and minutes, two digits each', () => {
    expect(clockTime(at(28, 14, 32, 59))).toBe('14:32');
    expect(clockTime(at(28, 9, 5))).toBe('09:05');
    expect(clockTime(at(28, 0, 0))).toBe('00:00');
  });
  test('the full date and time, in French', () => {
    expect(fullDateTime(at(28, 14, 32))).toBe('samedi 28 novembre 2026 à 14:32');
    expect(fullDateTime(at(1, 9, 5))).toBe('dimanche 1 novembre 2026 à 09:05');
  });
});

describe('startOfDay, daysBetween', () => {
  test('midnight of the day', () => {
    expect(startOfDay(at(28, 23, 59, 59))).toBe(at(28));
    expect(startOfDay(at(28))).toBe(at(28));
  });
  test('midnight: one second apart, one day apart', () => {
    expect(daysBetween(at(27, 23, 59, 59), at(28, 0, 0, 0))).toBe(1);
    expect(daysBetween(at(28, 0, 0, 0), at(28, 23, 59, 59))).toBe(0);
  });
  test('calendar days, not 24 h spans', () => {
    expect(daysBetween(at(27, 0, 1), at(28, 23, 59))).toBe(1);
    expect(daysBetween(at(21, 23, 59), at(28, 0, 1))).toBe(7);
    expect(daysBetween(at(20, 23, 59), at(28, 0, 1))).toBe(8);
  });
  test('a later day is negative', () => {
    expect(daysBetween(at(29, 0, 0), at(28, 23, 59))).toBe(-1);
  });
  test('across a month', () => {
    expect(daysBetween(at(31, 12, 0, 0, 9), at(1, 12))).toBe(1); // 31 October → 1 November
  });
  test('across a change of summer time (Europe: the last Sundays of March and October), still whole days', () => {
    expect(daysBetween(new Date(2026, 2, 28, 12).getTime(), new Date(2026, 2, 30, 12).getTime())).toBe(2);
    expect(daysBetween(new Date(2026, 9, 24, 12).getTime(), new Date(2026, 9, 26, 12).getTime())).toBe(2);
  });
});

describe('minutesLeft', () => {
  test('counts whole minutes up', () => {
    expect(minutesLeft(10 * 60_000, 0)).toBe(10);
    expect(minutesLeft(60_001, 0)).toBe(2);
    expect(minutesLeft(1, 0)).toBe(1);
  });
  test('is 0 once over', () => {
    expect(minutesLeft(0, 0)).toBe(0);
    expect(minutesLeft(5, 10)).toBe(0);
  });
});
