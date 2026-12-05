// The brush and the eraser on the animated layer stamp the strip's selection (one step); elsewhere they act as before.
// « Animer » makes a still project an animation; too large a canvas: the limit note offers to bring it to 800 px.
import { addInkStroke, FULL_PROFILE, makeShape, type DrawDocument } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { animated, frameIds, framesLayer } from '../test/anim';
import { blank, plus, storeOf } from '../test/docs';
import { bench } from '../test/tools';
import { brushTool } from '../tools/brush';
import { eraserTool } from '../tools/eraser';
import { animate, fitForAnimation } from './animate';

const cellsOf = (doc: DrawDocument) => {
  const l = doc.layers.find(x => x.kind === 'frames');
  if (l?.kind !== 'frames') throw new Error('frames');
  return l.cells;
};

describe('painting the frames', () => {
  test('the brush on the animated layer: a stamp on each selected frame, one step', () => {
    const doc = animated(5);
    const f = frameIds(doc);
    const b = bench(brushTool, doc);
    b.store.getState().select([framesLayer(doc)]);
    b.store.getState().set({ frame: f[1], frameKeys: { a: f[1], b: f[3] } });
    b.drag([
      { x: 10, y: 10 },
      { x: 60, y: 40 },
    ]);
    const cells = cellsOf(b.doc());
    expect(f.map(id => cells[id].stamps.length)).toEqual([0, 1, 1, 1, 0]);
    const stamp = b.doc().stamps[cells[f[1]].stamps[0]];
    expect(stamp.mode).toBe('over');
    expect(stamp.element.kind).toBe('ink');
    expect(b.doc().layers).toHaveLength(1); // no ink layer added
    b.store.getState().undo();
    expect(b.doc()).toBe(doc);
  });

  test('the eraser on it: an erasing stamp on the selection; « Restaurer » stays a mask', () => {
    const doc = animated(3);
    const f = frameIds(doc);
    const b = bench(eraserTool, doc);
    b.store.getState().select([framesLayer(doc)]);
    b.drag([
      { x: 10, y: 10 },
      { x: 30, y: 30 },
    ]);
    const cells = cellsOf(b.doc());
    expect(cells[f[0]].stamps).toHaveLength(1);
    expect(cells[f[1]].stamps).toHaveLength(0);
    expect(b.doc().stamps[cells[f[0]].stamps[0]].mode).toBe('erase');
  });

  test('the brush on an ink layer of an animated project: an ink stroke, as before', () => {
    let doc = animated(2);
    const r = addInkStroke(
      doc,
      { pts: [0, 0, 5, 5], size: 4, colour: '#000000ff', smoothing: 0.5, thinning: 0 },
      { layer: null, fresh: true },
      FULL_PROFILE,
    );
    if (!r.ok || !r.layer) throw new Error('ink');
    doc = r.doc;
    const b = bench(brushTool, doc);
    b.store.getState().select([r.layer]);
    b.drag([
      { x: 10, y: 10 },
      { x: 60, y: 40 },
    ]);
    const ink = b.doc().layers.find(l => l.id === r.layer);
    expect(ink?.kind === 'ink' && ink.strokes).toHaveLength(2);
    expect(Object.keys(b.doc().stamps)).toHaveLength(0);
  });
});

describe('« Animer »', () => {
  test('a still project: one frame, an empty animated layer chosen, one step', () => {
    const small = { ...blank(), canvas: { ...blank().canvas, width: 600, height: 400 } };
    const doc = plus(small, makeShape(small, { shape: 'rect', w: 10, h: 10, strokeWidth: 1 }, { x: 5, y: 5 }));
    const store = storeOf(doc);
    expect(animate(store)).toBe(true);
    const now = store.getState().history.present.doc;
    expect(now.timeline?.frames).toHaveLength(1);
    expect(store.getState().selection).toEqual([framesLayer(now)]);
    expect(store.getState().frame).toBe(now.timeline?.frames[0].id);
    store.getState().undo();
    expect(store.getState().history.present.doc).toBe(doc);
    expect(store.getState().frame).toBeNull();
  });

  test('too large: refused (side), then brought to 800 px and animated in one step', () => {
    const doc = { ...blank(), canvas: { ...blank().canvas, format: 'square' as const, width: 1024, height: 1024 } };
    const store = storeOf(doc);
    expect(animate(store)).toBe(false);
    expect(store.getState().notice?.refusal).toEqual({ kind: 'side', limit: 800, width: 1024, height: 1024 });
    expect(animate(store, true)).toBe(true);
    const now = store.getState().history.present.doc;
    expect([now.canvas.width, now.canvas.height]).toEqual([800, 800]);
    expect(now.timeline).not.toBeNull();
    expect(store.getState().notice).toBeNull();
    store.getState().undo();
    expect(store.getState().history.present.doc).toBe(doc);
  });

  test('« Libre » keeps its ratio', () => {
    const doc = { ...blank(), canvas: { ...blank().canvas, width: 1600, height: 900 } };
    const fit = fitForAnimation(doc, FULL_PROFILE);
    expect([fit.canvas.width, fit.canvas.height]).toEqual([800, 450]);
  });
});
