// A new layer on the strip's scope (spec draw-app « Frise : portée des actions »; proposal choices 25, 26): what an
// operation asking it (`onScope`: drawn, pasted, imported) adds is visible on the current frame, the strip's
// selection or every frame; what does not ask it (a duplicate) keeps its own span; a still level is left as it is.
// The brush never draws into an ink layer its span hides on the current frame.
import { addLayer, duplicateLayers, makeShape, spanIndices, type DrawDocument } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { animatedDoc } from '../test/anim';
import { blank, storeOf } from '../test/docs';
import { bench } from '../test/tools';
import { brushTool } from '../tools/brush';
import { frameDoc, levelDoc } from './levels';
import type { EditorStore } from './store';

const rect = (d: DrawDocument) => makeShape(d, { shape: 'rect', w: 40, h: 40, strokeWidth: 1 }, { x: 100, y: 100 });

/** A rectangle added through the funnel (`onScope` as given); its span's indices. */
function add(store: EditorStore, onScope = true) {
  const s = store.getState();
  const doc = frameDoc(s);
  const l = rect(doc);
  s.apply(addLayer(doc, l, s.profile), { select: [l.id], adding: 'shape', onScope });
  const view = levelDoc(store.getState());
  return spanIndices(
    view,
    view.layers.find(x => x.id === l.id)!,
  );
}

describe('a new layer on the scope', () => {
  const at = (store: EditorStore, a: number, b: number) => {
    const f = levelDoc(store.getState()).timeline!.frames;
    store.getState().set({ frame: f[a].id, frameKeys: { a: f[a].id, b: f[b].id } });
  };

  test('Sélection: the selection (one frame chosen: the current one)', () => {
    const store = storeOf(animatedDoc(8));
    at(store, 2, 5);
    expect(add(store)).toEqual({ from: 2, to: 5 });
    at(store, 6, 6);
    expect(add(store)).toEqual({ from: 6, to: 6 });
  });

  test('Image: the current frame; Toutes: every frame', () => {
    const store = storeOf(animatedDoc(8));
    at(store, 2, 5);
    store.getState().set({ scope: 'frame' });
    expect(add(store)).toEqual({ from: 2, to: 2 });
    store.getState().set({ scope: 'all' });
    expect(add(store)).toBe('all');
  });

  test('without `onScope`, a still level: as it is', () => {
    const store = storeOf(animatedDoc(8));
    at(store, 2, 5);
    expect(add(store, false)).toBe('all');
    expect(add(storeOf(blank()))).toBe('all');
  });

  test('a duplicate keeps its original’s span', () => {
    const store = storeOf(animatedDoc(8));
    at(store, 2, 5);
    add(store);
    at(store, 7, 7);
    const s = store.getState();
    const r = duplicateLayers(frameDoc(s), s.selection, s.profile);
    s.apply(r, r.ok ? { select: r.ids } : {});
    const view = levelDoc(store.getState());
    expect(spanIndices(view, view.layers.at(-1)!)).toEqual({ from: 2, to: 5 });
  });

  test('the brush leaves an ink layer hidden on the current frame: a new one, on the scope', () => {
    const b = bench(brushTool, animatedDoc(6));
    const f = levelDoc(b.store.getState()).timeline!.frames;
    b.store.getState().set({ frame: f[1].id, frameKeys: { a: f[1].id, b: f[1].id } });
    b.store.getState().select([]);
    b.drag([
      { x: 100, y: 100 },
      { x: 200, y: 200 },
    ]);
    const inks = () => levelDoc(b.store.getState()).layers.filter(l => l.kind === 'ink');
    expect(inks()).toHaveLength(1);
    expect(spanIndices(levelDoc(b.store.getState()), inks()[0])).toEqual({ from: 1, to: 1 });
    b.store.getState().set({ frame: f[4].id, frameKeys: { a: f[4].id, b: f[4].id } });
    b.drag([
      { x: 100, y: 300 },
      { x: 200, y: 300 },
    ]);
    expect(inks()).toHaveLength(2);
    expect(spanIndices(levelDoc(b.store.getState()), inks()[1])).toEqual({ from: 4, to: 4 });
    b.store.getState().set({ frame: f[1].id, frameKeys: { a: f[1].id, b: f[1].id } });
    b.store.getState().select([inks()[0].id]);
    b.drag([
      { x: 300, y: 100 },
      { x: 300, y: 200 },
    ]);
    expect(inks()).toHaveLength(2); // visible here: the stroke goes into it
  });
});
