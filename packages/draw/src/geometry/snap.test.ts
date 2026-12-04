import { describe, expect, it } from 'vitest';
import { snapAngle, snapBox, snapPoint, snapToGrid, type SnapOptions } from './snap.js';

const base: SnapOptions = {
  grid: null,
  guides: true,
  others: [],
  canvas: { width: 1000, height: 800 },
  tolerance: 6,
  zoom: 1,
};

describe('snapping', () => {
  it('snaps to the grid by the nearest edge, and angles by 15°', () => {
    expect(snapToGrid(23, 16)).toBe(16);
    expect(snapToGrid(25, 16)).toBe(32);
    const r = snapBox({ x: 18, y: 30, w: 100, h: 40 }, { ...base, guides: false, grid: 16 });
    expect(r).toEqual({ dx: -2, dy: 2, guides: [] });
    expect(snapBox({ x: 18, y: 30, w: 100, h: 40 }, { ...base, guides: false })).toEqual({ dx: 0, dy: 0, guides: [] });
    expect(snapAngle(22)).toBe(15);
    expect(snapAngle(23)).toBe(30);
  });

  it('aligns on another layer’s edge or centre within the tolerance, with the guide spanning both', () => {
    const other = { x: 300, y: 300, w: 100, h: 100 };
    const r = snapBox({ x: 296, y: 100, w: 50, h: 50 }, { ...base, others: [other] });
    expect(r.dx).toBe(4);
    expect(r.dy).toBe(0);
    // its left edge on the other's, its right edge on the other's centre
    expect(r.guides).toEqual([
      { axis: 'x', at: 300, from: 100, to: 400 },
      { axis: 'x', at: 350, from: 100, to: 400 },
    ]);
    const centre = snapBox({ x: 322, y: 500, w: 50, h: 50 }, { ...base, others: [other] });
    expect(centre.dx).toBe(3);
    expect(centre.guides.map(g => g.at)).toEqual([350]);
  });

  it('aligns on the canvas’ edges and centre; the tolerance is in screen pixels', () => {
    const r = snapBox({ x: 473, y: 10, w: 50, h: 50 }, base);
    expect(r.dx).toBe(2);
    expect(r.guides).toContainEqual({ axis: 'x', at: 500, from: 0, to: 800 });
    expect(snapBox({ x: 473, y: 100, w: 50, h: 50 }, { ...base, zoom: 4 }).dx).toBe(0);
    expect(snapBox({ x: 473, y: 100, w: 50, h: 50 }, { ...base, zoom: 0.25 }).dx).toBe(2);
  });

  it('prefers a guide to the grid on each axis', () => {
    const r = snapBox({ x: 497, y: 30, w: 6, h: 6 }, { ...base, grid: 16 });
    expect(r.dx).toBe(0);
    expect(r.dy).toBe(2);
    expect(r.guides.every(g => g.axis === 'x')).toBe(true);
  });

  it('snaps a point being drawn', () => {
    const p = snapPoint({ x: 997, y: 403 }, base);
    expect({ x: p.x, y: p.y }).toEqual({ x: 1000, y: 400 });
    expect(p.guides).toHaveLength(2);
    expect(snapPoint({ x: 7, y: 9 }, { ...base, guides: false, grid: 16 })).toMatchObject({ x: 0, y: 16 });
  });
});
