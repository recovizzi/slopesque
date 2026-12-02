// formatAway: the rounded unit of an absence, and its boundaries; /hote refused (hostStays) or possible (hostGone).
import { describe, expect, it, test } from 'vitest';
import { activeIds, formatAway, hostGone, hostStays, isActive } from './away.js';

const min = (n: number) => n * 60_000;
const hour = (n: number) => n * 3_600_000;
const day = (n: number) => n * 86_400_000;

describe('formatAway', () => {
  test('under an hour: minutes, at least 1', () => {
    expect(formatAway(0)).toBe('1 min');
    expect(formatAway(-5000)).toBe('1 min');
    expect(formatAway(min(1) - 1)).toBe('1 min');
    expect(formatAway(min(5))).toBe('5 min');
    expect(formatAway(min(40))).toBe('40 min');
    expect(formatAway(hour(1) - 1)).toBe('59 min');
  });
  test('under a day: hours, rounded down', () => {
    expect(formatAway(hour(1))).toBe('1 h');
    expect(formatAway(hour(5) + min(20))).toBe('5 h');
    expect(formatAway(hour(5) + min(59))).toBe('5 h');
    expect(formatAway(day(1) - 1)).toBe('23 h');
  });
  test('under a week: days', () => {
    expect(formatAway(day(1))).toBe('1 j');
    expect(formatAway(day(3))).toBe('3 j');
    expect(formatAway(day(7) - 1)).toBe('6 j');
  });
  test('under 30 days: weeks', () => {
    expect(formatAway(day(7))).toBe('1 sem.');
    expect(formatAway(day(20))).toBe('2 sem.');
    expect(formatAway(day(30) - 1)).toBe('4 sem.');
  });
  test('under a year: months of 30 days, at most 11', () => {
    expect(formatAway(day(30))).toBe('1 mois');
    expect(formatAway(day(150))).toBe('5 mois');
    expect(formatAway(day(364))).toBe('11 mois');
  });
  test('from a year: years', () => {
    expect(formatAway(day(365))).toBe('1 an');
    expect(formatAway(day(2 * 365 - 1))).toBe('1 an');
    expect(formatAway(day(2 * 365))).toBe('2 ans');
  });
  test('never a long count of minutes', () => {
    expect(formatAway(min(4320))).toBe('3 j');
  });
});

describe('hostStays', () => {
  const now = 1_000_000_000,
    away = (ms: number) => ({ presence: 'away' as const, awaySince: now - ms });
  it('the absence as the players list writes it, the wait rounded up', () => {
    expect(hostStays({ presence: 'here', awaySince: null }, now)).toBe(
      "L'hôte est là : tu pourras prendre sa place s'il est absent depuis 5 min.",
    );
    expect(hostStays(away(2 * 60_000), now)).toBe(
      "L'hôte est absent depuis 2 min : tu pourras prendre sa place dans 3 min.",
    );
    expect(hostStays(away(10_000), now)).toBe(
      "L'hôte est absent depuis 1 min : tu pourras prendre sa place dans 5 min.",
    );
    expect(hostStays(away(4 * 60_000 + 59_000), now)).toBe(
      "L'hôte est absent depuis 4 min : tu pourras prendre sa place dans 1 min.",
    );
  });
});

describe('hostGone', () => {
  const now = 1_000_000_000;
  it('away for 5 min or more, gone, or no longer a member', () => {
    expect(hostGone(undefined, now)).toBe(true);
    expect(hostGone({ presence: 'gone', awaySince: now - 1000 }, now)).toBe(true);
    expect(hostGone({ presence: 'away', awaySince: now - 5 * 60_000 }, now)).toBe(true);
    expect(hostGone({ presence: 'away', awaySince: now - 5 * 60_000 + 1 }, now)).toBe(false);
    expect(hostGone({ presence: 'here', awaySince: null }, now)).toBe(false);
  });
});

describe('isActive', () => {
  const now = day(100);
  test('connected, or last seen less than a week ago', () => {
    expect(isActive({ presence: 'here', awaySince: null }, now)).toBe(true);
    expect(isActive({ presence: 'away', awaySince: now - min(2) }, now)).toBe(true);
    expect(isActive({ presence: 'gone', awaySince: now - day(7) + 1 }, now)).toBe(true);
  });
  test('absent for a week or more: not active', () => {
    expect(isActive({ presence: 'gone', awaySince: now - day(7) }, now)).toBe(false);
    expect(isActive({ presence: 'gone', awaySince: now - day(30) }, now)).toBe(false);
  });
  test('activeIds keeps the ids', () => {
    const m = (id: string, presence: 'here' | 'gone', awaySince: number | null) => ({ id, presence, awaySince });
    expect(activeIds([m('a', 'here', null), m('b', 'gone', now - day(8)), m('c', 'gone', now - day(1))], now)).toEqual([
      'a',
      'c',
    ]);
  });
});
