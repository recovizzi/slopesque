import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Wheel } from './index.js';
import { seeded } from './test-support.js';

beforeEach(() => void seeded(5));
afterEach(() => void vi.restoreAllMocks());

describe('Roulette', () => {
  it('propositions without weight share what is left of 100; over 100 is refused', () => {
    const items = [
      { label: 'Pizza', weight: '50' },
      { label: 'Sushi', weight: '' },
      { label: 'Tacos', weight: '' },
    ];
    expect(Wheel.shares(items).map(Math.round)).toEqual([50, 25, 25]);
    expect(
      Wheel.problem([
        { label: 'A', weight: '80' },
        { label: 'B', weight: '30' },
      ]),
    ).toBe('over');
  });
  it('the winner is the sector under the drawn angle', () => {
    expect(Wheel.sectorAt([50, 25, 25], 10)).toBe(0);
    expect(Wheel.sectorAt([50, 25, 25], 200)).toBe(1);
    const s = Wheel.draw([
      { label: 'A', weight: '' },
      { label: 'B', weight: '' },
    ]);
    expect(s.winner).toBe(Wheel.sectorAt(s.shares, s.angle));
  });
  it('reads a typed weight: a comma is a decimal point, empty is none, a negative is no number', () => {
    expect([Wheel.weightOf('12,5'), Wheel.weightOf('12.5'), Wheel.weightOf(' 3 ')]).toEqual([12.5, 12.5, 3]);
    expect(Wheel.weightOf('')).toBeNull();
    expect(Wheel.weightOf('-1')).toBeNaN();
    expect(Wheel.weightOf('abc')).toBeNaN();
  });
  it('draws the same angle for the same random source, within the circle', () => {
    const items = [
      { label: 'A', weight: '' },
      { label: 'B', weight: '' },
    ];
    const a = Wheel.draw(items, 1, 0);
    vi.restoreAllMocks();
    seeded(5);
    const b = Wheel.draw(items, 1, 0);
    expect(a.angle).toBe(b.angle);
    expect(a.angle).toBeGreaterThanOrEqual(0);
    expect(a.angle).toBeLessThan(360);
  });
});
