// The six eases (add-draw-motion task 3.1): CSS cubic-bezier curves solved like browsers do, a hold, exact ends.
import { describe, expect, it } from 'vitest';
import { EASES } from '../schema/motion.js';
import { bezierAt, EASE_CURVES, easeAt, mirrorEase } from './ease.js';

describe('the eases', () => {
  it('start at exactly 0 and end at exactly 1, all six, and stay there outside', () => {
    for (const e of EASES) {
      expect(easeAt(e, 0)).toBe(0);
      expect(easeAt(e, 1)).toBe(1);
      expect(easeAt(e, -0.5)).toBe(0);
      expect(easeAt(e, 1.5)).toBe(1);
    }
  });

  it('Régulière is the progress itself', () => {
    for (const p of [0.1, 0.25, 0.5, 0.9]) expect(easeAt('linear', p)).toBeCloseTo(p, 12);
  });

  it('Douce (ease-in-out) is symmetric around its middle', () => {
    expect(easeAt('smooth', 0.5)).toBeCloseTo(0.5, 6);
    expect(easeAt('smooth', 0.25) + easeAt('smooth', 0.75)).toBeCloseTo(1, 6);
    expect(easeAt('smooth', 0.25)).toBeCloseTo(0.1291, 3);
  });

  it('Accélère and Ralentit are the CSS ease-in and ease-out, each the other backwards', () => {
    expect(easeAt('in', 0.5)).toBeCloseTo(0.3154, 3);
    expect(easeAt('out', 0.5)).toBeCloseTo(0.6846, 3);
    for (const p of [0.1, 0.3, 0.6, 0.85]) expect(easeAt('out', p)).toBeCloseTo(1 - easeAt('in', 1 - p), 6);
    expect(mirrorEase('in')).toBe('out');
    expect(mirrorEase('out')).toBe('in');
    for (const e of ['smooth', 'linear', 'back', 'hold'] as const) expect(mirrorEase(e)).toBe(e);
  });

  it('Rebond overshoots by about 10 % then comes back, never below 0', () => {
    const values = Array.from({ length: 199 }, (_, i) => easeAt('back', (i + 1) / 200));
    const peak = Math.max(...values);
    expect(peak).toBeGreaterThan(1.07);
    expect(peak).toBeLessThan(1.12);
    expect(Math.min(...values)).toBeGreaterThan(0);
    expect(easeAt('back', 0.999)).toBeGreaterThan(1);
  });

  it('D’un coup holds the start until the end', () => {
    expect([0.01, 0.5, 0.999].map(p => easeAt('hold', p))).toEqual([0, 0, 0]);
  });

  it('a curve is monotonic in its time and solved precisely (Newton, then bisection)', () => {
    const flat = [0.9, 0, 0.1, 1] as const; // a near-flat slope in the middle: Newton stalls there
    let last = 0;
    for (let i = 1; i < 100; i++) {
      const v = bezierAt(flat, i / 100);
      expect(v).toBeGreaterThanOrEqual(last);
      last = v;
    }
    expect(bezierAt(flat, 0.5)).toBeCloseTo(0.5, 5);
    expect(Object.keys(EASE_CURVES).sort()).toEqual(
      EASES.filter(e => e !== 'hold')
        .slice()
        .sort(),
    );
  });
});
