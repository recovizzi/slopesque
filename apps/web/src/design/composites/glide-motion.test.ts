// The gliding indicator's motion (glide-motion.ts): the edge ahead leaves first, the one behind follows with a slight
// overshoot and never folds the box; the pill drawn by its three pieces.
import { describe, expect, test } from 'vitest';
import { bezier, GLIDE_MS, glideAt, glideFrames, pillTransforms, type Box } from './glide-motion';

const A: Box = { l: 0, t: 0, w: 36, h: 36 },
  B: Box = { l: 0, t: 152, w: 36, h: 36 }; // four tools down

describe('bezier', () => {
  test('its ends, and the overshoot of the edge behind', () => {
    const lag = bezier(0.34, 1.32, 0.64, 1);
    expect(lag(0)).toBe(0);
    expect(lag(1)).toBe(1);
    expect(Math.max(...Array.from({ length: 99 }, (_, i) => lag((i + 1) / 100)))).toBeGreaterThan(1);
    expect(bezier(0, 0, 1, 1)(0.3)).toBeCloseTo(0.3, 3);
  });
});

describe('glideAt', () => {
  // the share of the way an edge has gone: from its start (a0) to its end (a1)
  const gone = (now: number, a0: number, a1: number) => (now - a0) / (a1 - a0);
  test('down: the bottom edge leads, the top follows; it stretches on the way', () => {
    const mid = glideAt(A, B, 60);
    expect(gone(mid.t + mid.h, 36, 188)).toBeGreaterThan(2 * gone(mid.t, 0, 152));
    expect(mid.h).toBeGreaterThan(60);
  });
  test('up: the top edge leads', () => {
    const mid = glideAt(B, A, 60);
    expect(gone(mid.t, 152, 0)).toBeGreaterThan(2 * gone(mid.t + mid.h, 188, 36));
    expect(mid.h).toBeGreaterThan(60);
  });
  test('the overshoot never folds it below 60 % of its size', () => {
    for (let ms = 0; ms <= GLIDE_MS; ms += 5) expect(glideAt(A, B, ms).h).toBeGreaterThanOrEqual(36 * 0.6 - 1e-9);
  });
  test('its ends: where it left, where it lands', () => {
    expect(glideAt(A, B, 0)).toEqual(A);
    expect(glideAt(A, B, GLIDE_MS)).toEqual(B);
  });
});

describe('the pill', () => {
  test('a round at rest: two caps on it, no band', () => {
    expect(pillTransforms(B, 36)).toEqual([
      'translate(0px, 152px) scale(1)',
      'translate(0px, 152px) scale(1)',
      'translate(18px, 152px) scale(0, 1)',
    ]);
  });
  test('a text option, wider than high: the caps at its ends, the band between their centres', () => {
    expect(pillTransforms({ l: 10, t: 2, w: 66, h: 26 }, 26)).toEqual([
      'translate(10px, 2px) scale(1)',
      'translate(50px, 2px) scale(1)',
      'translate(23px, 2px) scale(1.5385, 1)',
    ]);
  });
  test('the frames: from the old place to the new one, the same count for each piece', () => {
    const [a, b, band] = glideFrames(A, B, 10);
    expect(a).toHaveLength(11);
    expect(b).toHaveLength(11);
    expect(band[0]).toEqual({ offset: 0, transform: 'translate(18px, 0px) scale(0, 1)' });
    const stretch = /^translate\(0px, [\d.]+px\) scale\(1, ([\d.]+)\)$/.exec(String(band[2]!.transform)); // on the way down
    expect(Number(stretch?.[1])).toBeGreaterThan(1);
    expect(a[10]).toEqual({ offset: 1, transform: 'translate(0px, 152px) scale(1)' });
  });
});
