// What follows a change of the document is part of the change's own `set` (store/follow.ts): a subscriber never sees
// a current frame, strip keys or a chosen stroke the document no longer has. A result made asynchronously goes
// through `apply` with its blobs and the project's weight (store/commit-async.ts).
import {
  addInkStroke,
  deleteFrames,
  FULL_PROFILE,
  makeImage,
  removeInkStroke,
  type DrawDocument,
  type InkLayer,
} from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { brushTool } from '../tools/brush';
import { setPicking } from '../tools/ink-pick';
import { animStore, frameIds } from '../test/anim';
import { blank, storeOf, withRects } from '../test/docs';
import { commitAsync } from './commit-async';
import { frameDoc, rootDoc } from './levels';
import type { EditorStore, EditorStoreState } from './state';

/** Every state the store published, from now on. */
function published(store: EditorStore): EditorStoreState[] {
  const seen: EditorStoreState[] = [];
  store.subscribe(s => void seen.push(s));
  return seen;
}

/** A blank document with one ink layer of two strokes, the store on it, the brush choosing strokes. */
function inked() {
  let doc: DrawDocument = blank();
  for (const y of [100, 200]) {
    const look = { pts: [100, y, 150, y + 5, 200, y], colour: '#000000ff', size: 10, smoothing: 0.6, thinning: 0.5 };
    const r = addInkStroke(doc, look, { layer: doc.layers[0]?.id ?? null, fresh: false }, FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    doc = r.doc;
  }
  const ink = doc.layers[0] as InkLayer;
  const store = storeOf(doc);
  store.getState().setTool('brush');
  setPicking(store, brushTool, true);
  store.getState().set({ stroke: { layer: ink.id, stroke: ink.strokes[1].id } });
  return { store, ink };
}

describe('the strip follows the document in the same set', () => {
  test('the current frame deleted: one state published, its frame and keys frames of the timeline', () => {
    const store = animStore(6);
    const f = frameIds(rootDoc(store.getState()));
    store.getState().set({ frame: f[4], frameKeys: { a: f[3], b: f[5] } });
    const seen = published(store);
    expect(store.getState().apply(deleteFrames(rootDoc(store.getState()), f.slice(3)), { on: 'level' })).toBe(true);
    expect(seen).toHaveLength(1);
    expect(seen[0].frame).toBe(f[2]);
    expect(seen[0].frameKeys).toEqual({ a: f[2], b: f[2] });
  });

  test('a redo taking the current frame away: one state, the frame now at its place', () => {
    const store = animStore(4);
    const f = frameIds(rootDoc(store.getState()));
    store.getState().apply(deleteFrames(rootDoc(store.getState()), [f[3]]), { on: 'level' });
    store.getState().undo();
    store.getState().set({ frame: f[3], frameKeys: { a: f[3], b: f[3] } });
    const seen = published(store);
    store.getState().redo();
    expect(seen).toHaveLength(1);
    expect(seen[0].frame).toBe(f[2]);
    expect(seen[0].frameKeys).toEqual({ a: f[2], b: f[2] });
  });
});

describe('the chosen stroke', () => {
  test('its stroke deleted: no stroke chosen, in the step’s own state', () => {
    const { store, ink } = inked();
    const seen = published(store);
    store.getState().apply(removeInkStroke(frameDoc(store.getState()), ink.id, ink.strokes[1].id));
    expect(seen).toHaveLength(1);
    expect(seen[0].stroke).toBeNull();
  });

  test('another stroke deleted: the choice stays', () => {
    const { store, ink } = inked();
    store.getState().apply(removeInkStroke(frameDoc(store.getState()), ink.id, ink.strokes[0].id));
    expect(store.getState().stroke).toEqual({ layer: ink.id, stroke: ink.strokes[1].id });
  });

  test('« Traits » off or another tool: no stroke chosen', () => {
    const a = inked();
    setPicking(a.store, brushTool, false);
    expect(a.store.getState().stroke).toBeNull();
    const b = inked();
    b.store.getState().setTool('select');
    expect(b.store.getState().stroke).toBeNull();
  });
});

describe('a result made asynchronously', () => {
  const picture = (doc: DrawDocument, bytes: number) => {
    const id = 'c'.repeat(64);
    const d = { ...doc, assets: { [id]: { mime: 'image/webp' as const, w: 10, h: 10, bytes } } };
    return { id, doc: { ...d, layers: [...d.layers, makeImage(d, { asset: id, w: 10, h: 10 }, { x: 5, y: 5 })] } };
  };

  test('applied with its blobs in one state, the result chosen', () => {
    const store = storeOf(withRects(1));
    const from = frameDoc(store.getState());
    const made = picture(from, 10);
    const seen = published(store);
    const blobs = new Map([[made.id, new Blob(['x'])]]);
    expect(commitAsync(store, from, made.doc, { blobs, select: [made.doc.layers[1].id] })).toBe(true);
    expect(seen).toHaveLength(1);
    expect(seen[0].blobs.get(made.id)).toBe(blobs.get(made.id));
    expect(rootDoc(seen[0]).assets[made.id]).toBeDefined();
    expect(seen[0].selection).toEqual([made.doc.layers[1].id]);
  });

  test('the view changed meanwhile, or nothing changed: dropped', () => {
    const store = storeOf(withRects(1));
    const from = frameDoc(store.getState());
    expect(commitAsync(store, from, from)).toBe(false);
    store.getState().apply(withRects(2));
    expect(commitAsync(store, from, picture(from, 10).doc)).toBe(false);
    expect(rootDoc(store.getState()).layers).toHaveLength(2);
  });

  test('past the profile’s weight: its notice, nothing enters, its blobs neither', () => {
    const profile = { ...FULL_PROFILE, limits: { ...FULL_PROFILE.limits, projectBytes: 5000 } };
    const store = storeOf(withRects(1), profile);
    const from = frameDoc(store.getState());
    const made = picture(from, 10_000);
    const blobs = new Map([[made.id, new Blob(['x'.repeat(10_000)])]]);
    expect(commitAsync(store, from, made.doc, { blobs })).toBe(false);
    const s = store.getState();
    expect(s.notice?.refusal).toMatchObject({ kind: 'bytes', limit: 5000 });
    expect(rootDoc(s)).toBe(from);
    expect(s.blobs.has(made.id)).toBe(false);
  });
});
