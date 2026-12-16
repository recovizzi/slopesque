import { describe, expect, it } from 'vitest';
import { canGrab, edgeGrab, heldTarget, pull, type Hold } from './hand.js';

const W = 20;
const s = { deadZone: 1, slantRun: 5 };
const hold = (hand = { x: 16, y: 10 }): Hold => {
  const G = edgeGrab(hand, W);
  return { G, T0: G, hand };
};

describe('the hand that holds a page', () => {
  it('takes a page only on its outer half, by its edge at the hand’s height', () => {
    expect(canGrab(9.9, W, 0.5)).toBe(false);
    expect(canGrab(10, W, 0.5)).toBe(true);
    expect(canGrab(19.5, W, 0.5)).toBe(true);
    expect(edgeGrab({ x: 13, y: 4 }, W)).toEqual({ x: W, y: 4 });
  });

  it('a dead zone: small moves around the grab point leave the page flat', () => {
    const h = hold();
    for (const [dx, dy] of [
      [0.3, 0],
      [-0.5, 0.4],
      [0.9, -0.9],
      [0, 2],
      [1, 0],
    ] as const)
      expect(heldTarget(h, { x: h.hand.x - dx, y: h.hand.y + dy }, s)).toEqual(h.G);
  });

  it('pulling outward (away from the binding) never folds the page', () => {
    const h = hold();
    for (const x of [16.5, 18, 25, 60]) expect(heldTarget(h, { x, y: 3 }, s)).toEqual(h.G);
  });

  it('past the dead zone the page comes smoothly, then at the hand’s pace', () => {
    expect(pull(1, 1)).toBe(0);
    expect(pull(1.1, 1)).toBeCloseTo(0.005, 9);
    expect(pull(2, 1)).toBeCloseTo(0.5, 9);
    expect(pull(7, 1)).toBeCloseTo(5.5, 9);
    // no step in its speed at either joint
    const slope = (x: number) => (pull(x + 1e-6, 1) - pull(x - 1e-6, 1)) / 2e-6;
    expect(slope(1)).toBeCloseTo(0, 3);
    expect(slope(2)).toBeCloseTo(1, 3);
    for (let x = 0; x < 10; x += 0.01) expect(pull(x + 0.01, 1) - pull(x, 1)).toBeLessThanOrEqual(0.01 + 1e-9);
  });

  it('the fold slants with the hand only as far as the page has come', () => {
    const h = hold();
    // a steep pull just past the dead zone: barely slanted
    const near = heldTarget(h, { x: h.hand.x - 1.5, y: h.hand.y - 3 }, s);
    expect(h.G.x - near.x).toBeCloseTo(0.125, 9);
    expect(Math.abs(near.y - h.G.y)).toBeLessThan(0.01);
    // further, the hand's direction, at most 45°
    const far = heldTarget(h, { x: h.hand.x - 9, y: h.hand.y - 4 }, s);
    expect(far.x).toBeCloseTo(h.G.x - 7.5, 9);
    expect(far.y).toBeCloseTo(h.G.y - (4 * 7.5) / 9, 9);
    const steep = heldTarget(h, { x: h.hand.x - 9, y: h.hand.y + 30 }, s);
    expect(steep.y - h.G.y).toBeCloseTo(7.5, 9);
  });

  it('a lifted corner taken where it is: the hand moves it from there', () => {
    const G = { x: W, y: 20 };
    const h: Hold = { G, T0: { x: 18.8, y: 19.6 }, hand: { x: 19.5, y: 19.5 } };
    expect(heldTarget(h, { x: 19.6, y: 19.5 }, s)).toEqual(h.T0);
    expect(heldTarget(h, { x: 10.5, y: 19.5 }, s)).toEqual({ x: 18.8 - 7.5, y: 19.6 });
  });
});
