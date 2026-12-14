import { describe, expect, it } from 'vitest';
import { clampPan, frameFor, project, viewSize, zoomAt, zoomed } from './framing.js';

const box = { x0: -22, x1: 22, y0: -11, y1: 11 };

describe('the framing', () => {
  it('the box fills 86 % of the limiting dimension', () => {
    const f = frameFor({ box, tiltDeg: 14 }, 0.5, 16 / 9, 28, 0.86);
    const xs = [project(f, 28, 16 / 9, box.x0, 0)[0], project(f, 28, 16 / 9, box.x1, 0)[0]];
    const ys = [project(f, 28, 16 / 9, 0, box.y0)[1], project(f, 28, 16 / 9, 0, box.y1)[1]];
    const extent = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2;
    expect(extent).toBeGreaterThan(0.8);
    expect(extent).toBeLessThanOrEqual(0.861);
  });

  it('a zoom keeps the point under the pointer where it is, from ×1 to ×3', () => {
    const base = frameFor({ box, tiltDeg: 14 }, 0.5, 1.5, 28, 0.86);
    const at = { x: 10, y: 4 };
    const z = zoomAt(base, { zoom: 1, px: 0, py: 0 }, 2, 3, at);
    const before = project(base, 28, 1.5, at.x, at.y);
    const after = project(zoomed(base, z), 28, 1.5, at.x, at.y);
    expect(after[0]).toBeCloseTo(before[0] * 1, 0);
    expect(zoomAt(base, z, 10, 3, at).zoom).toBe(3);
    expect(zoomAt(base, z, 0.1, 3, at)).toEqual({ zoom: 1, px: 0, py: 0 });
  });

  it('panned zoomed, the book keeps most of the view', () => {
    const base = frameFor({ box, tiltDeg: 14 }, 0.5, 1.5, 28, 0.86);
    const view = viewSize(base, 28, 1.5);
    const z = clampPan(base, { zoom: 2, px: 500, py: -500 }, box, view);
    expect(base.cx + z.px).toBeLessThan(box.x1);
    expect(base.cy + z.py).toBeGreaterThan(box.y0);
  });
});
