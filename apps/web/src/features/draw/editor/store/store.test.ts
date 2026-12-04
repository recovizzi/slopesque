// The editor's store: every change of the document through apply (a refusal: its notice), undo and redo, the gestures
// of many changes as one step, the chosen layers kept to those of the document, the blobs of the present.
import { FULL_PROFILE, makeShape, setHidden, translateLayers } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { blank, storeOf, withRects } from '../test/docs';
import { blobsOf } from './store';

describe('the editor store', () => {
  test('apply pushes a step; undo and redo walk it', () => {
    const store = storeOf(withRects(2));
    const first = store.getState().history.present;
    const [a] = first.layers;
    expect(store.getState().apply(translateLayers(first, [a.id], 5, 0))).toBe(true);
    expect(store.getState().history.present.layers[0].t.x).toBe(a.t.x + 5);
    store.getState().undo();
    expect(store.getState().history.present).toBe(first);
    store.getState().redo();
    expect(store.getState().history.present.layers[0].t.x).toBe(a.t.x + 5);
  });

  test('a refused operation shows its notice and changes nothing', () => {
    const store = storeOf(withRects(FULL_PROFILE.limits.layers));
    const doc = store.getState().history.present;
    const extra = makeShape(doc, { shape: 'rect', w: 10, h: 10, strokeWidth: 1 }, { x: 0, y: 0 });
    const ok = store.getState().apply(
      { ok: false, refusal: { kind: 'layers', limit: 10, count: 10 } },
      {
        adding: extra.kind,
      },
    );
    expect(ok).toBe(false);
    expect(store.getState().history.present).toBe(doc);
    expect(store.getState().notice).toEqual({
      kind: 'limit',
      refusal: { kind: 'layers', limit: 10, count: 10 },
      adding: 'shape',
    });
  });

  test('changes under one gesture key make one step, until the gesture ends', () => {
    const store = storeOf(withRects(1));
    const start = store.getState().history.present;
    const id = start.layers[0].id;
    for (let i = 0; i < 4; i++) {
      const doc = store.getState().history.present;
      store.getState().apply(translateLayers(doc, [id], 1, 0), { gesture: `nudge:${id}` });
    }
    store.getState().endGesture();
    store.getState().apply(translateLayers(store.getState().history.present, [id], 1, 0), { gesture: `nudge:${id}` });
    store.getState().undo();
    expect(store.getState().history.present.layers[0].t.x).toBe(start.layers[0].t.x + 4);
    store.getState().undo();
    expect(store.getState().history.present).toBe(start);
  });

  test('the chosen layers are those of the document; apply may choose others', () => {
    const store = storeOf(withRects(3));
    const ids = store.getState().history.present.layers.map(l => l.id);
    store.getState().select([ids[0], 'gone', ids[2]]);
    expect(store.getState().selection).toEqual([ids[0], ids[2]]);
    const doc = store.getState().history.present;
    store.getState().apply({ ...doc, layers: doc.layers.slice(1) });
    expect(store.getState().selection).toEqual([ids[2]]);
    store.getState().undo();
    expect(store.getState().selection).toEqual([ids[2]]);
    store.getState().apply(setHidden(store.getState().history.present, ids[1], true), { select: [ids[1]] });
    expect(store.getState().selection).toEqual([ids[1]]);
  });

  test('each tool keeps its options; the tool changes once', () => {
    const store = storeOf(blank());
    store.getState().setOptions('shapes', { shape: 'star' });
    store.getState().setOptions('shapes', { stroke: 8 });
    expect(store.getState().options.shapes).toEqual({ shape: 'star', stroke: 8 });
    const before = store.getState();
    store.getState().setTool('select');
    expect(store.getState()).toBe(before);
    store.getState().setTool('shapes');
    expect(store.getState().tool).toBe('shapes');
  });

  test('blobsOf keeps the blobs the document references', () => {
    const id = 'a'.repeat(64);
    const doc = { ...blank(), assets: { [id]: { mime: 'image/webp' as const, w: 1, h: 1, bytes: 1 } } };
    const blob = new Blob(['x']);
    const out = blobsOf(
      doc,
      new Map([
        [id, blob],
        ['b'.repeat(64), blob],
      ]),
    );
    expect([...out.keys()]).toEqual([id]);
  });
});
