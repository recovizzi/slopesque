// @vitest-environment happy-dom
// Snapping a resize: the dragged edge goes to the grid or a guide, the opposite side stays, a uniform scale keeps its
// proportions, Ctrl, Alt and a turned layer are free.
import { Rect } from 'fabric';
import { snapBox, type SnapOptions } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import type { Snapper } from '../engine/types';
import { draggedEdges, snapResize, type ResizeKeys, type ResizeTransform } from './resize';

const OPTIONS: SnapOptions = {
  grid: 16,
  guides: true,
  others: [],
  canvas: { width: 1000, height: 1000 },
  tolerance: 6,
  zoom: 1,
};
const snapper =
  (o: Partial<SnapOptions> = {}): Snapper =>
  box =>
    snapBox(box, { ...OPTIONS, ...o });

const keys = (k: Partial<ResizeKeys> = {}): ResizeKeys => ({ ctrlKey: false, metaKey: false, altKey: false, ...k });

/** A 100 × 50 rectangle at (32, 32), being dragged by `corner` to scale (sx, sy) from its fixed side. */
function drag(corner: string, sx: number, sy: number, angle = 0) {
  const o = new Rect({
    left: 32,
    top: 32,
    width: 100,
    height: 50,
    angle,
    strokeWidth: 0,
    originX: 'left',
    originY: 'top',
  });
  const origin = {
    originX: corner.includes('l') ? 'right' : corner.includes('r') ? 'left' : 'center',
    originY: corner.includes('t') ? 'bottom' : corner.includes('b') ? 'top' : 'center',
  } as const;
  const t: ResizeTransform = { corner, ...origin, original: { scaleX: 1, scaleY: 1 } };
  const pin = o.getPointByOrigin(origin.originX, origin.originY);
  o.set({ scaleX: sx, scaleY: sy });
  o.setPositionByOrigin(pin, origin.originX, origin.originY);
  o.setCoords();
  return { o, t };
}

describe('draggedEdges', () => {
  test('the edges a handle drags', () => {
    expect(draggedEdges('tl')).toEqual({ x: 'l', y: 't' });
    expect(draggedEdges('mr')).toEqual({ x: 'r', y: null });
    expect(draggedEdges('mb')).toEqual({ x: null, y: 'b' });
  });
});

describe('snapResize', () => {
  test('the right edge goes to the grid, the left stays', () => {
    const { o, t } = drag('mr', 1.09, 1); // right edge at 32 + 109 = 141 → 144
    snapResize(o, t, keys(), snapper(), []);
    const b = o.getBoundingRect();
    expect(b.left).toBeCloseTo(32);
    expect(b.left + b.width).toBeCloseTo(144);
    expect(b.height).toBeCloseTo(50);
  });

  test('the left edge goes to the grid, the right stays', () => {
    const { o, t } = drag('ml', 1.2, 1); // left edge at 132 - 120 = 12 → 16
    snapResize(o, t, keys(), snapper(), []);
    const b = o.getBoundingRect();
    expect(b.left).toBeCloseTo(16);
    expect(b.left + b.width).toBeCloseTo(132);
  });

  test('a guide wins over the grid and is drawn', () => {
    const { o, t } = drag('mr', 1.07, 1); // right edge at 139: an other layer's edge at 138
    const guides = snapResize(o, t, keys(), snapper({ grid: null, others: [{ x: 138, y: 300, w: 40, h: 40 }] }), []);
    expect(o.getBoundingRect().left + o.getBoundingRect().width).toBeCloseTo(138);
    expect(guides.some(g => g.axis === 'x' && g.at === 138)).toBe(true);
  });

  test('a uniform scale keeps its proportions', () => {
    const { o, t } = drag('br', 1.09, 1.09);
    snapResize(o, t, keys(), snapper({ grid: 16 }), []);
    expect(o.scaleX / o.scaleY).toBeCloseTo(1);
    const b = o.getBoundingRect();
    expect(b.left).toBeCloseTo(32);
    expect(b.top).toBeCloseTo(32);
  });

  test('Ctrl, Alt and a turned layer resize free', () => {
    for (const [k, angle] of [
      [{ ctrlKey: true }, 0],
      [{ altKey: true }, 0],
      [{}, 30],
    ] as const) {
      const { o, t } = drag('mr', 1.09, 1, angle);
      const before = o.scaleX;
      expect(snapResize(o, t, keys(k), snapper(), [])).toEqual([]);
      expect(o.scaleX).toBe(before);
    }
  });

  test('nothing snaps when snapping is off', () => {
    const { o, t } = drag('mr', 1.09, 1);
    const off: Snapper = () => null;
    expect(snapResize(o, t, keys(), off, [])).toEqual([]);
    expect(o.scaleX).toBe(1.09);
  });
});
