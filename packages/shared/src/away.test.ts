// formatAway: the rounded unit of an absence, and its boundaries.
import { describe, expect, test } from 'vitest';
import { formatAway } from './away.js';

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
