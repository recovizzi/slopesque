import { describe, expect, it } from 'vitest';
import { makeInk, makeShape, makeText, makeVector, makeZone } from '../layers.js';
import { isMasked, maskSteps } from '../geometry/mask.js';
import { toCanvas } from '../geometry/matrix.js';
import { blank, plus, withImage, withRects } from '../test-support.js';
import type { DrawDocument } from '../types.js';
import { setLocked, setTransform } from './layers.js';
import { addMaskStroke, clearMask } from './mask.js';

const erase = (pts: number[], size = 20) => ({ op: 'erase' as const, pts, size, hardness: 0.8 });

describe('the eraser mask', () => {
  it('keeps a stroke in the layer plane: back on the canvas, the points are where they were drawn', () => {
    const d0 = withRects(1);
    const id = d0.layers[0].id;
    const d = setTransform(d0, id, { rotation: 30, scaleX: 2, scaleY: 2, flipY: true });
    const next = addMaskStroke(d, id, erase([110, 95, 130, 105]));
    const l = next.layers[0];
    expect(l.mask).toHaveLength(1);
    const m = l.mask[0];
    expect(m.size).toBeCloseTo(10, 9);
    expect(m.hardness).toBe(0.8);
    const back = toCanvas(l.t, { x: m.pts[2], y: m.pts[3] });
    expect(back.x).toBeCloseTo(130, 9);
    expect(back.y).toBeCloseTo(105, 9);
  });

  it('works on every kind of layer', () => {
    let d: DrawDocument = withImage(blank(), 'a', 100);
    d = plus(d, makeShape(d, { shape: 'star', w: 50, h: 50, strokeWidth: 0 }, { x: 50, y: 50 }));
    d = plus(d, makeVector(d, [], { x: 50, y: 50 }));
    d = plus(
      d,
      makeText(
        d,
        { text: 'Bonne nuit', font: 'caveat', size: 30, weight: 400, italic: false, align: 'left' },
        { x: 9, y: 9 },
      ),
    );
    d = plus(d, makeInk(d, { x: 0, y: 0 }));
    d = plus(d, makeZone(d, { shape: 'rect', w: 10, h: 10, mode: 'blur', amount: 4 }, { x: 0, y: 0 }));
    for (const l of d.layers) {
      const n = addMaskStroke(d, l.id, erase([1, 1, 2, 2]));
      expect(n.layers.find(x => x.id === l.id)?.mask).toHaveLength(1);
    }
  });

  it('adds restore strokes after erase strokes, in order, and « Restaurer » empties it', () => {
    const d = withRects(1);
    const id = d.layers[0].id;
    let n = addMaskStroke(d, id, erase([100, 100]));
    n = addMaskStroke(n, id, { op: 'restore', pts: [100, 100], size: 5, hardness: 2 });
    expect(n.layers[0].mask.map(m => [m.op, m.hardness])).toEqual([
      ['erase', 0.8],
      ['restore', 1],
    ]);
    expect(isMasked(n.layers[0])).toBe(true);
    expect(isMasked({ mask: [n.layers[0].mask[1]] })).toBe(false);
    const cleared = clearMask(n, id);
    expect(cleared.layers[0].mask).toEqual([]);
    expect(clearMask(cleared, id)).toBe(cleared);
  });

  it('changes nothing on a locked layer, an unknown one, or without a finite point', () => {
    const d = withRects(2);
    const id = d.layers[0].id;
    const locked = setLocked(d, id, true);
    expect(addMaskStroke(locked, id, erase([1, 1]))).toBe(locked);
    expect(addMaskStroke(d, 'nope', erase([1, 1]))).toBe(d);
    expect(addMaskStroke(d, id, erase([NaN, 1]))).toBe(d);
    const masked = addMaskStroke(d, id, erase([1, 1]));
    expect(clearMask(setLocked(masked, id, true), id).layers[0].mask).toHaveLength(1);
    expect(masked.layers[1]).toBe(d.layers[1]);
  });

  it('is painted in steps: a restore stroke cuts the erase strokes before it, never those after', () => {
    const e1 = { op: 'erase' as const, pts: [0, 0], size: 20, hardness: 0.75 };
    const e2 = { ...e1, pts: [5, 5] };
    const soft = { ...e1, hardness: 0.25 };
    const r = { op: 'restore' as const, pts: [0, 0], size: 20, hardness: 0.75 };
    const e3 = { ...e1, pts: [9, 9] };
    const steps = maskSteps([e1, e2, soft, r, e3]);
    expect(steps).toEqual([
      { op: 'erase', strokes: [e1, e2], feather: 2.5, cuts: [r] },
      { op: 'erase', strokes: [soft], feather: 7.5, cuts: [r] },
      { op: 'restore', stroke: r },
      { op: 'erase', strokes: [e3], feather: 2.5, cuts: [] },
    ]);
    expect(maskSteps([])).toEqual([]);
  });
});
