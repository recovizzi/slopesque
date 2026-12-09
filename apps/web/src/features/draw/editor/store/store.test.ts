// The editor's store: every change of the document through apply (a refusal: its notice), undo and redo, the gestures
// of many changes as one step, the chosen layers kept to those of the document, the blobs of the present.
import {
  createHistory,
  FULL_PROFILE,
  makeImage,
  makeShape,
  projectSnapshot,
  removeLayers,
  setHidden,
  translateLayers,
} from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { blank, plus, storeOf, withRects } from '../test/docs';
import { blobsOf, keptPast } from './kept';
import { createEditorStore } from './store';

describe('the editor store', () => {
  test('apply pushes a step; undo and redo walk it', () => {
    const store = storeOf(withRects(2));
    const first = store.getState().history.present.doc;
    const [a] = first.layers;
    expect(store.getState().apply(translateLayers(first, [a.id], 5, 0))).toBe(true);
    expect(store.getState().history.present.doc.layers[0].t.x).toBe(a.t.x + 5);
    store.getState().undo();
    expect(store.getState().history.present.doc).toBe(first);
    store.getState().redo();
    expect(store.getState().history.present.doc.layers[0].t.x).toBe(a.t.x + 5);
  });

  test('a refused operation shows its notice and changes nothing', () => {
    const store = storeOf(withRects(FULL_PROFILE.limits.layers));
    const doc = store.getState().history.present.doc;
    const extra = makeShape(doc, { shape: 'rect', w: 10, h: 10, strokeWidth: 1 }, { x: 0, y: 0 });
    const ok = store.getState().apply(
      { ok: false, refusal: { kind: 'layers', limit: 10, count: 10 } },
      {
        adding: extra.kind,
      },
    );
    expect(ok).toBe(false);
    expect(store.getState().history.present.doc).toBe(doc);
    expect(store.getState().notice).toEqual({
      kind: 'limit',
      refusal: { kind: 'layers', limit: 10, count: 10 },
      adding: 'shape',
    });
  });

  test('changes under one gesture key make one step, until the gesture ends', () => {
    const store = storeOf(withRects(1));
    const start = store.getState().history.present.doc;
    const id = start.layers[0].id;
    for (let i = 0; i < 4; i++) {
      const doc = store.getState().history.present.doc;
      store.getState().apply(translateLayers(doc, [id], 1, 0), { gesture: `nudge:${id}` });
    }
    store.getState().endGesture();
    store
      .getState()
      .apply(translateLayers(store.getState().history.present.doc, [id], 1, 0), { gesture: `nudge:${id}` });
    store.getState().undo();
    expect(store.getState().history.present.doc.layers[0].t.x).toBe(start.layers[0].t.x + 4);
    store.getState().undo();
    expect(store.getState().history.present.doc).toBe(start);
  });

  test('the chosen layers are those of the document; apply may choose others', () => {
    const store = storeOf(withRects(3));
    const ids = store.getState().history.present.doc.layers.map(l => l.id);
    store.getState().select([ids[0], 'gone', ids[2]]);
    expect(store.getState().selection).toEqual([ids[0], ids[2]]);
    const doc = store.getState().history.present.doc;
    store.getState().apply({ ...doc, layers: doc.layers.slice(1) });
    expect(store.getState().selection).toEqual([ids[2]]);
    store.getState().undo();
    expect(store.getState().selection).toEqual([ids[2]]);
    store.getState().apply(setHidden(store.getState().history.present.doc, ids[1], true), { select: [ids[1]] });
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

  test('a picture deleted: its asset leaves the present, its blob kept for the undo that brings it back', () => {
    const id = 'a'.repeat(64);
    const asset = { mime: 'image/webp' as const, w: 10, h: 10, bytes: 10 };
    const withAsset = { ...blank(), assets: { [id]: asset } };
    const doc = plus(withAsset, makeImage(withAsset, { asset: id, w: 10, h: 10 }, { x: 5, y: 5 }));
    const blobs = new Map([[id, new Blob(['x'])]]);
    const store = createEditorStore({ profile: FULL_PROFILE, document: doc, blobs, tool: 'select', renderer: null });
    expect(store.getState().apply(removeLayers(doc, [doc.layers[0].id]))).toBe(true);
    const present = store.getState().history.present.doc;
    expect(present.assets).toEqual({});
    const past = store.getState().history.past;
    expect([...blobsOf(present, store.getState().blobs, past).keys()]).toEqual([id]);
    store.getState().undo();
    expect(store.getState().history.present.doc.assets).toEqual({ [id]: asset });
  });

  test('blobsOf keeps the blobs the document and the kept steps reference', () => {
    const [a, b, c] = ['a', 'b', 'c'].map(x => x.repeat(64));
    const asset = { mime: 'image/webp' as const, w: 1, h: 1, bytes: 1 };
    const doc = { ...blank(), assets: { [a]: asset } };
    const blob = new Blob(['x']);
    const all = new Map([a, b, c].map(id => [id, blob]));
    expect([...blobsOf(doc, all).keys()]).toEqual([a]);
    expect([...blobsOf(doc, all, [projectSnapshot({ ...blank(), assets: { [c]: asset } })]).keys()]).toEqual([a, c]);
  });

  test('a history started from kept steps; the steps a host keeps: the newest of the profile’s count', () => {
    const d = withRects(3);
    const past = [withRects(1), withRects(2)].map(projectSnapshot);
    const s = createEditorStore({
      profile: FULL_PROFILE,
      document: d,
      past,
      blobs: new Map(),
      tool: 'select',
      renderer: null,
    });
    expect(s.getState().history.past).toEqual(past);
    s.getState().undo();
    expect(s.getState().history.present).toEqual(past[1]);
    const h = createHistory(d, FULL_PROFILE.limits, [...past, ...past, ...past, ...past, ...past, ...past]);
    expect(keptPast(h, FULL_PROFILE)).toEqual(h.past.slice(-10));
    expect(keptPast(h, { ...FULL_PROFILE, limits: { ...FULL_PROFILE.limits, keptHistory: 0 } })).toEqual([]);
  });
});
