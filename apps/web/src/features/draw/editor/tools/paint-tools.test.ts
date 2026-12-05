// Gomme (its layer: the chosen one, else the one under the pointer; Effacer / Restaurer into its mask), Pot (exact
// hits, the background), Pipette (the primary, Alt or Maj the secondary, one step), Flouter une zone (a layer drawn by
// dragging; its options change the chosen zone), « Libre » that grows after each step.
import { FULL_PROFILE, makeZone, setLocked, translateLayers, type DrawDocument, type ZoneLayer } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { blank, plus, storeOf, withRects } from '../test/docs';
import { bench } from '../test/tools';
import { bucketTool } from './bucket';
import { eraserTarget, eraserTool } from './eraser';
import { eyedropperTool } from './eyedropper';
import { zoneTool } from './zone';

const zones = (doc: DrawDocument) => doc.layers.filter((l): l is ZoneLayer => l.kind === 'zone');

describe('the eraser', () => {
  test('its layer: the chosen one, else the one under the pointer; never a locked, hidden or zone layer', () => {
    let doc = withRects(3);
    const [a, b, c] = doc.layers.map(l => l.id);
    expect(eraserTarget(doc, [a], c)).toBe(a);
    expect(eraserTarget(doc, [], c)).toBe(c);
    expect(eraserTarget(doc, [], null)).toBeNull();
    expect(eraserTarget(doc, [a, b], b)).toBe(b);
    expect(eraserTarget(doc, [a, b], c)).toBeNull();
    doc = setLocked(doc, a, true);
    expect(eraserTarget(doc, [a], c)).toBeNull();
    expect(eraserTarget(doc, [], a)).toBeNull();
    doc = plus(doc, makeZone(doc, { shape: 'rect', w: 9, h: 9, mode: 'blur', amount: 4 }, { x: 0, y: 0 }));
    expect(eraserTarget(doc, [], doc.layers[3].id)).toBeNull();
  });

  test('a stroke goes into the mask of the layer under the pointer, which is then chosen; Restaurer too', () => {
    const doc = withRects(2);
    const [, b] = doc.layers;
    const t = bench(eraserTool, doc, { hit: () => b.id });
    t.drag([
      { x: 180, y: 100 },
      { x: 220, y: 100 },
    ]);
    expect(t.doc().layers[1].mask).toMatchObject([{ op: 'erase', size: 40, hardness: 0.7 }]);
    expect(t.store.getState().selection).toEqual([b.id]);
    t.store.getState().setOptions('eraser', { mode: 'restore', size: 10, hardness: 100 });
    t.drag([{ x: 200, y: 100 }]);
    expect(t.doc().layers[1].mask.map(m => m.op)).toEqual(['erase', 'restore']);
    expect(t.doc().layers[0].mask).toEqual([]);
  });

  test('its trail shows while erasing, nothing changes before the release, and nothing without a layer', () => {
    const doc = withRects(1);
    const t = bench(eraserTool, doc);
    t.drag([
      { x: 10, y: 10 },
      { x: 30, y: 10 },
    ]);
    expect(t.doc()).toBe(doc);
    expect(t.engine.previews.every(p => p === null)).toBe(true);
    const u = bench(eraserTool, doc, { hit: () => doc.layers[0].id });
    u.session.down({
      type: 'down',
      p: { x: 90, y: 100 },
      screen: { x: 0, y: 0 },
      shift: false,
      alt: false,
      ctrl: false,
    });
    u.session.move({
      type: 'move',
      p: { x: 99, y: 100 },
      screen: { x: 0, y: 0 },
      shift: false,
      alt: false,
      ctrl: false,
    });
    expect(u.engine.previews.at(-1)?.marks).toMatchObject([{ fill: true }]);
    expect(u.doc()).toBe(doc);
  });
});

describe('the bucket and the eyedropper', () => {
  test('the bucket fills the shape under the pointer with the primary, else the background', () => {
    const t = bench(bucketTool, withRects(1));
    const primary = t.doc().palette.primary;
    t.drag([{ x: 600, y: 600 }]);
    expect(t.doc().canvas.background).toBe(primary);
    t.store.getState().apply(t.doc()); // nothing new: no step
    t.drag([{ x: 100, y: 100 }]);
    expect(t.doc().layers[0]).toMatchObject({ fill: primary });
  });

  test('the eyedropper sets the primary (Alt or Maj: the secondary), a drag one step kept among the recent', () => {
    let colour = '#111111ff';
    const t = bench(eyedropperTool, blank(), { sample: () => colour });
    const before = t.doc();
    t.session.down({ type: 'down', p: { x: 1, y: 1 }, screen: { x: 1, y: 1 }, shift: false, alt: false, ctrl: false });
    colour = '#222222ff';
    t.session.move({ type: 'move', p: { x: 2, y: 1 }, screen: { x: 2, y: 1 }, shift: false, alt: false, ctrl: false });
    t.session.up({ type: 'up', p: { x: 2, y: 1 }, screen: { x: 2, y: 1 }, shift: false, alt: false, ctrl: false });
    expect(t.doc().palette.primary).toBe('#222222ff');
    expect(t.doc().palette.recent[0]).toBe('#222222ff');
    t.store.getState().undo();
    expect(t.doc()).toBe(before);
    t.drag([{ x: 1, y: 1 }], { alt: true });
    expect(t.doc().palette.secondary).toBe('#222222ff');
  });

  test('taken from the secondary’s swatches, the eyedropper sets the secondary (Alt or Maj: still the secondary)', () => {
    const t = bench(eyedropperTool, blank(), { sample: () => '#333333ff' });
    t.store.getState().setOptions('eyedropper', { role: 'secondary' });
    const primary = t.doc().palette.primary;
    t.drag([{ x: 1, y: 1 }]);
    expect(t.doc().palette).toMatchObject({ primary, secondary: '#333333ff' });
  });

  test('off the board, the eyedropper changes nothing', () => {
    const t = bench(eyedropperTool, blank());
    const before = t.doc();
    t.drag([{ x: -5, y: -5 }]);
    expect(t.doc()).toBe(before);
  });
});

describe('the blurring zone', () => {
  test('dragging draws a zone layer of the options, chosen; a click draws nothing', () => {
    const t = bench(zoneTool, withRects(1));
    t.store.getState().setOptions('zone', { shape: 'ellipse', mode: 'pixelate', amount: 10 });
    t.drag([
      { x: 100, y: 100 },
      { x: 200, y: 160 },
    ]);
    expect(zones(t.doc())).toMatchObject([{ shape: 'ellipse', mode: 'pixelate', amount: 10, w: 100, h: 60 }]);
    expect(zones(t.doc())[0].t).toMatchObject({ x: 150, y: 130 });
    expect(t.store.getState().selection).toEqual([zones(t.doc())[0].id]);
    t.drag([{ x: 300, y: 300 }]);
    expect(zones(t.doc())).toHaveLength(1);
  });

  test('past the layers’ limit, no zone and the notice', () => {
    const t = bench(zoneTool, withRects(FULL_PROFILE.limits.layers));
    t.drag([
      { x: 0, y: 0 },
      { x: 50, y: 50 },
    ]);
    expect(zones(t.doc())).toHaveLength(0);
    expect(t.store.getState().notice).toMatchObject({ adding: 'zone' });
  });
});

describe('« Libre » grows', () => {
  test('a layer moved past an edge grows the board in the same step; a fixed format keeps its size', () => {
    const store = storeOf(withRects(1)); // « Libre », 1024 × 768
    const doc = store.getState().history.present.doc;
    store.getState().apply(translateLayers(doc, [doc.layers[0].id], 1000, 0));
    const grown = store.getState().history.present.doc;
    expect(grown.canvas.width).toBeGreaterThan(1024);
    expect(grown.canvas.width).toBeLessThanOrEqual(2048);
    store.getState().undo();
    expect(store.getState().history.present.doc).toBe(doc);
    const square = storeOf({ ...doc, canvas: { ...doc.canvas, format: 'square', width: 1024, height: 1024 } });
    const d = square.getState().history.present.doc;
    square.getState().apply(translateLayers(d, [d.layers[0].id], 1000, 0));
    expect(square.getState().history.present.doc.canvas.width).toBe(1024);
  });
});
