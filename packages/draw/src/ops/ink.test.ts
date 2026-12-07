import { describe, expect, it } from 'vitest';
import { layerBounds, localBounds } from '../geometry/bounds.js';
import { FULL_PROFILE } from '../profile.js';
import { blank, withRects } from '../test-support.js';
import type { DrawDocument, InkLayer, Layer, Rect } from '../types.js';
import { setLocked, setTransform } from './layers.js';
import {
  addInkStroke,
  inkStrokeAt,
  moveInkStroke,
  recentreInk,
  recolourInkStroke,
  removeInkStroke,
  type NewInkStroke,
} from './ink.js';

const zig = (x: number, y: number): NewInkStroke => ({
  pts: [x, y, x + 20, y + 10, x + 40, y, x + 60, y + 10],
  size: 8,
  colour: '#112233ff',
  smoothing: 0.5,
  thinning: 0.55,
});

/** One stroke's box on the canvas (its outline's; null: unknown stroke). */
const inkStrokeBounds = (l: InkLayer, stroke: string): Rect | null => {
  const s = l.strokes.find(x => x.id === stroke);
  return s ? layerBounds({ ...l, strokes: [s] }) : null;
};

function draw(doc: DrawDocument, s: NewInkStroke, layer: string | null = null, fresh = false) {
  const r = addInkStroke(doc, s, { layer, fresh }, FULL_PROFILE);
  if (!r.ok) throw new Error('refused');
  return r;
}

const ink = (d: DrawDocument, id: string | null): InkLayer => {
  const l = d.layers.find(x => x.id === id);
  if (l?.kind !== 'ink') throw new Error('not ink');
  return l;
};

const close = (a: Rect | null, b: Rect | null, digits = 6) => {
  expect(a && b).toBeTruthy();
  if (!a || !b) return;
  for (const k of ['x', 'y', 'w', 'h'] as const) expect(a[k]).toBeCloseTo(b[k], digits);
};

describe('the brush', () => {
  it('makes « Encre 1 » on top with the first stroke, centred on it, where it was drawn', () => {
    const d = blank();
    const r = draw(d, zig(100, 100));
    expect(r.doc.layers).toHaveLength(1);
    const l = ink(r.doc, r.layer);
    expect(l.name).toBe('Encre 1');
    expect(l.strokes.map(s => s.id)).toEqual([r.stroke]);
    const local = localBounds(l);
    expect(local && local.x + local.w / 2).toBeCloseTo(0, 9);
    expect(local && local.y + local.h / 2).toBeCloseTo(0, 9);
    // the same outline as drawn straight on the canvas
    const straight = { ...l, t: { ...l.t, x: 0, y: 0 }, strokes: [{ ...l.strokes[0], pts: [...zig(100, 100).pts] }] };
    close(layerBounds(l), layerBounds(straight));
  });

  it('puts ten strokes in the chosen ink layer, one layer; Shift makes « Encre 2 »', () => {
    let r = draw(blank(), zig(0, 0));
    const first = r.layer;
    for (let i = 1; i < 10; i++) r = draw(r.doc, zig(i * 10, i * 5), first);
    expect(r.doc.layers).toHaveLength(1);
    expect(ink(r.doc, first).strokes).toHaveLength(10);
    const shifted = draw(r.doc, zig(5, 5), first, true);
    expect(shifted.doc.layers.map(l => l.name)).toEqual(['Encre 1', 'Encre 2']);
  });

  it('makes a new ink layer just above a chosen layer of another kind, or a locked ink layer', () => {
    const d = withRects(3);
    const chosen = d.layers[0].id;
    const r = draw(d, zig(0, 0), chosen);
    expect(r.doc.layers.map(l => l.name)).toEqual(['Rectangle 1', 'Encre 1', 'Rectangle 2', 'Rectangle 3']);
    const locked = setLocked(r.doc, r.layer ?? '', true);
    const again = draw(locked, zig(9, 9), r.layer);
    expect(again.doc.layers.map(l => l.name)).toEqual([
      'Rectangle 1',
      'Encre 1',
      'Encre 2',
      'Rectangle 2',
      'Rectangle 3',
    ]);
    expect(ink(again.doc, r.layer).strokes).toHaveLength(1);
  });

  it('refuses a new ink layer beyond the layers, and a stroke beyond the strokes of a layer', () => {
    const full = withRects(10);
    expect(addInkStroke(full, zig(0, 0), { layer: null, fresh: false }, FULL_PROFILE)).toEqual({
      ok: false,
      refusal: { kind: 'layers', limit: 10, count: 10 },
    });
    const small = { ...FULL_PROFILE, limits: { ...FULL_PROFILE.limits, inkStrokes: 2 } };
    let r = addInkStroke(blank(), zig(0, 0), { layer: null, fresh: false }, small);
    if (!r.ok) throw new Error('refused');
    const id = r.layer;
    r = addInkStroke(r.doc, zig(5, 0), { layer: id, fresh: false }, small);
    if (!r.ok) throw new Error('refused');
    const before = r.doc;
    expect(addInkStroke(before, zig(9, 0), { layer: id, fresh: false }, small)).toEqual({
      ok: false,
      refusal: { kind: 'inkStrokes', limit: 2, count: 2 },
    });
    // a fresh layer is still possible
    expect(addInkStroke(before, zig(9, 0), { layer: id, fresh: true }, small).ok).toBe(true);
  });

  it('keeps the strokes in the layer plane: drawn on a turned, scaled layer, it lands under the pointer', () => {
    const r = draw(blank(), zig(100, 100));
    const id = r.layer ?? '';
    const turned = setTransform(r.doc, id, { rotation: 35, scaleX: 2, scaleY: 2, flipX: true });
    const r2 = draw(turned, zig(300, 200), id);
    const l = ink(r2.doc, id);
    expect(l.strokes[1].size).toBeCloseTo(4, 9);
    // the new stroke's box on the canvas: about where it was drawn (60 × 10 plus the brush)
    const b = inkStrokeBounds(l, r2.stroke ?? '');
    expect(b).not.toBeNull();
    if (!b) return;
    expect(b.x).toBeGreaterThan(290);
    expect(b.x + b.w).toBeLessThan(370);
    expect(b.y).toBeGreaterThan(190);
    expect(b.y + b.h).toBeLessThan(220);
    // the first stroke did not move
    close(inkStrokeBounds(l, r.stroke ?? ''), inkStrokeBounds(ink(turned, id), r.stroke ?? ''), 4);
  });

  it('changes nothing for a stroke without a finite point', () => {
    const d = blank();
    const r = addInkStroke(d, { ...zig(0, 0), pts: [NaN, NaN] }, { layer: null, fresh: false }, FULL_PROFILE);
    expect(r).toEqual({ ok: true, doc: d, layer: null, stroke: null });
  });

  it('shares the untouched layers', () => {
    const d = withRects(2);
    const r = draw(d, zig(0, 0));
    expect(r.doc.layers[0]).toBe(d.layers[0]);
    expect(r.doc.layers[1]).toBe(d.layers[1]);
  });
});

describe('a stroke inside its layer', () => {
  const two = () => {
    let r = draw(blank(), zig(0, 0));
    const id = r.layer ?? '';
    const a = r.stroke ?? '';
    r = draw(setTransform(r.doc, id, { rotation: 90 }), zig(200, 200), id);
    return { doc: r.doc, id, a, b: r.stroke ?? '' };
  };

  it('moves by a canvas delta, even in a turned layer; the other stroke stays', () => {
    const { doc, id, a, b } = two();
    const moved = moveInkStroke(doc, id, b, 30, -10);
    const before = inkStrokeBounds(ink(doc, id), b);
    const after = inkStrokeBounds(ink(moved, id), b);
    close(after, before && { ...before, x: before.x + 30, y: before.y - 10 }, 4);
    close(inkStrokeBounds(ink(moved, id), a), inkStrokeBounds(ink(doc, id), a), 4);
    expect(moveInkStroke(doc, id, b, 0, 0)).toBe(doc);
  });

  it('is recoloured, removed; the layer goes with its last stroke', () => {
    const { doc, id, a, b } = two();
    const red = recolourInkStroke(doc, id, a, '#ff0000ff');
    expect(ink(red, id).strokes.map(s => s.colour)).toEqual(['#ff0000ff', '#112233ff']);
    expect(recolourInkStroke(red, id, a, '#ff0000ff')).toBe(red);
    const one = removeInkStroke(doc, id, a);
    expect(ink(one, id).strokes.map(s => s.id)).toEqual([b]);
    expect(removeInkStroke(one, id, b).layers).toEqual([]);
    expect(removeInkStroke(doc, id, 'nope')).toBe(doc);
  });

  it('does not change in a locked layer', () => {
    const { doc, id, a } = two();
    const locked = setLocked(doc, id, true);
    expect(removeInkStroke(locked, id, a)).toBe(locked);
    expect(moveInkStroke(locked, id, a, 5, 5)).toBe(locked);
  });

  it('is found under the pointer, the topmost first', () => {
    let r = draw(blank(), zig(0, 0));
    const id = r.layer ?? '';
    const a = r.stroke;
    r = draw(r.doc, zig(0, 0), id);
    const l = ink(r.doc, id);
    expect(inkStrokeAt(l, { x: 20, y: 7 })).toBe(r.stroke);
    expect(inkStrokeAt(removeLayerStroke(l, r.stroke ?? ''), { x: 20, y: 7 })).toBe(a);
    expect(inkStrokeAt(l, { x: 500, y: 500 })).toBeNull();
  });
});

const removeLayerStroke = (l: InkLayer, s: string): InkLayer => ({ ...l, strokes: l.strokes.filter(x => x.id !== s) });

describe('recentring an ink layer', () => {
  it('moves its origin, not its strokes on the canvas', () => {
    const r = draw(blank(), zig(0, 0));
    const l: Layer = ink(r.doc, r.layer);
    if (l.kind !== 'ink') return;
    const off: InkLayer = {
      ...l,
      t: { ...l.t, rotation: 30, scaleX: 1.5 },
      strokes: l.strokes.map(s => ({ ...s, pts: s.pts.map(v => v + 40) })),
    };
    const c = recentreInk(off);
    close(layerBounds(c), layerBounds(off), 6);
    const lb = localBounds(c);
    expect(lb && lb.x + lb.w / 2).toBeCloseTo(0, 9);
    expect(recentreInk(c)).toBe(c);
  });
});
