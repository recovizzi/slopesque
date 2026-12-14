import { describe, expect, test } from 'vitest';
import { constant, rampTo, valueAt } from './automation.js';

describe('a gain’s course', () => {
  test('held before and after its points, straight between them', () => {
    const a = rampTo(constant(1), 1000, 0, 2000);
    expect(valueAt(a, 0)).toBe(1);
    expect(valueAt(a, 1000)).toBe(1);
    expect(valueAt(a, 2000)).toBe(0.5);
    expect(valueAt(a, 3000)).toBe(0);
    expect(valueAt(a, 9000)).toBe(0);
  });
  test('a ramp from where the course is now, what was planned after dropped', () => {
    const a = rampTo(rampTo(constant(0), 0, 1, 1000), 500, 0.2, 100);
    expect(valueAt(a, 500)).toBe(0.5);
    expect(valueAt(a, 550)).toBeCloseTo(0.35);
    expect(valueAt(a, 1000)).toBe(0.2);
  });
  test('at once (0 ms)', () => {
    const a = rampTo(constant(1), 100, 0.3, 0);
    expect(valueAt(a, 99)).toBe(1);
    expect(valueAt(a, 100)).toBe(0.3);
    expect(valueAt([], 5)).toBe(0);
  });
});
