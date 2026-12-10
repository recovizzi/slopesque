// The evolution's actions on the store (spec « Évolution : faire évoluer un calque », « le bandeau et les étapes »):
// « Faire évoluer » on the strip's selection (the editor on the « Fin », the layer chosen), a still project animated
// first, fewer than 3 frames asking « Ajouter des images » (added frames, or kept), the ease remembered, a step dragged
// as one step, the evolution stopped keeping the current frame's state.
import { framesOf, FULL_PROFILE, makeShape, translateLayers, type DrawDocument } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { animatedDoc } from '../test/anim';
import { layerOf, plus, storeOf } from '../test/docs';
import { evolving, smallRects } from '../test/levels';
import { frameDoc, frameIndexOf, levelDoc, rootDoc } from '../store/levels';
import type { EditorStore } from '../store/state';
import { answerEvolve, dragStep, evolve, framesToAdd, goToStep, setPassageOf, stopEvolution } from './start';

const frameIds = (doc: DrawDocument) => framesOf(doc).map(f => f.id);

/** An animation of `n` frames and a rectangle at (100, 100), the store on it, the rectangle chosen. */
function withBallon(n: number) {
  let doc = animatedDoc(n);
  const shape = makeShape(doc, { shape: 'rect', w: 100, h: 50, strokeWidth: 2 }, { x: 100, y: 100 });
  doc = plus(doc, shape);
  const store = storeOf(doc);
  store.getState().select([shape.id]);
  return { store, id: shape.id, frames: frameIds(doc) };
}

const on = (store: EditorStore, a: string, b = a) => store.getState().set({ frame: b, frameKeys: { a, b } });

describe('« Faire évoluer »', () => {
  test('on the strip’s selection 1 → 20: Début on the first, Fin on the last, the editor on the Fin', () => {
    const { store, id, frames } = withBallon(24);
    on(store, frames[0], frames[19]);
    expect(evolve(store, id)).toBe(true);
    const s = store.getState();
    expect(layerOf(rootDoc(s), id).motion!.keys.map(k => k.frame)).toEqual([frames[0], frames[19]]);
    expect(s.frame).toBe(frames[19]);
    expect(s.selection).toEqual([id]);
    expect(s.history.past.length).toBe(1);
  });

  test('a still project becomes animated: 10 frames, the Début on the first, the Fin on the last', () => {
    const still = smallRects(1);
    const store = storeOf(still);
    const id = still.layers[0].id;
    expect(evolve(store, id)).toBe(true);
    const view = levelDoc(store.getState());
    expect(framesOf(view)).toHaveLength(10);
    expect(view.layers.some(l => l.kind === 'frames')).toBe(false);
    const keys = layerOf(view, id).motion!.keys;
    expect(keys.map(k => k.frame)).toEqual([framesOf(view)[0].id, framesOf(view)[9].id]);
    expect(frameIndexOf(store.getState())).toBe(9);
  });

  test('three layers of a still project in turn: 10 frames once, then the others reuse them, nothing asked', () => {
    const still = smallRects(3);
    const store = storeOf(still);
    for (const l of still.layers) {
      expect(evolve(store, l.id)).toBe(true);
      expect(store.getState().ask).toBeNull();
    }
    const view = levelDoc(store.getState());
    const all = frameIds(view);
    expect(all).toHaveLength(10);
    for (const l of view.layers) expect(l.motion!.keys.map(k => k.frame)).toEqual([all[0], all[9]]);
    expect(frameIndexOf(store.getState())).toBe(9);
    expect(store.getState().history.past).toHaveLength(3);
  });

  test('on the last frame or the one before, without a selection: the whole timeline; from frame 8, 8 → 10', () => {
    const { store, id, frames } = withBallon(10);
    on(store, frames[8]);
    expect(evolve(store, id)).toBe(true);
    expect(layerOf(levelDoc(store.getState()), id).motion!.keys.map(k => k.frame)).toEqual([frames[0], frames[9]]);
    const other = withBallon(10);
    on(other.store, other.frames[7]);
    expect(evolve(other.store, other.id)).toBe(true);
    const keys = layerOf(levelDoc(other.store.getState()), other.id).motion!.keys.map(k => k.frame);
    expect(keys).toEqual([other.frames[7], other.frames[9]]);
    expect(frameIds(levelDoc(other.store.getState()))).toHaveLength(10);
  });

  test('fewer than 3 frames covered: « Ajouter des images » asked, nothing changed yet', () => {
    const { store, id, frames } = withBallon(2);
    on(store, frames[0], frames[1]);
    expect(evolve(store, id)).toBe(false);
    expect(store.getState().ask).toEqual({ kind: 'evolve', layer: id, from: frames[0], to: frames[1], covers: 2 });
    expect(store.getState().history.past).toHaveLength(0);
  });

  test('« Ajouter » 1 s at 10 per second: 9 frames after the Début, the Fin on the last, one step', () => {
    const { store, id, frames } = withBallon(2);
    on(store, frames[0], frames[1]);
    evolve(store, id);
    const view = levelDoc(store.getState());
    expect(framesToAdd(view, 10, 100, FULL_PROFILE)).toEqual({ wanted: 9, fit: 9 }); // 10 frames covered
    expect(framesToAdd(view, 2, 100, FULL_PROFILE)).toEqual({ wanted: 1, fit: 1 });
    expect(answerEvolve(store, { count: 9, ms: 100 })).toBe(true);
    const s = store.getState();
    const all = frameIds(levelDoc(s));
    expect(all).toHaveLength(11);
    const keys = layerOf(levelDoc(s), id).motion!.keys.map(k => all.indexOf(k.frame));
    expect(keys).toEqual([0, 9]);
    expect(s.ask).toBeNull();
    expect(s.history.past).toHaveLength(1);
    expect(frameIndexOf(s)).toBe(9);
  });

  test('« Garder ces images »: the evolution on the two frames asked', () => {
    const { store, id, frames } = withBallon(2);
    on(store, frames[0], frames[1]);
    evolve(store, id);
    expect(answerEvolve(store, null)).toBe(true);
    expect(layerOf(levelDoc(store.getState()), id).motion!.keys.map(k => k.frame)).toEqual(frames);
  });

  test('the frames that fit: never past the profile’s limit', () => {
    const view = animatedDoc(FULL_PROFILE.animation!.frames - 3);
    expect(framesToAdd(view, 10, 100, FULL_PROFILE).fit).toBe(3);
  });
});

describe('the banner’s and the marks’ actions', () => {
  test('an ease chosen becomes the next evolution’s', () => {
    const { store, id } = (() => {
      const e = evolving(10);
      return { ...e, store: storeOf(e.doc) };
    })();
    setPassageOf(store, id, 0, { ease: 'out' });
    const s = store.getState();
    expect(layerOf(levelDoc(s), id).motion!.keys[0].ease).toBe('out');
    expect(s.lastEase).toBe('out');
    setPassageOf(store, id, 0, { spin: 'ccw', turns: 2 });
    expect(layerOf(levelDoc(store.getState()), id).motion!.keys[0]).toMatchObject({ spin: 'ccw', turns: 2 });
  });

  test('a step dragged over several frames: one step of the history', () => {
    const e = evolving(10);
    const store = storeOf(e.doc);
    for (const to of [8, 7, 6]) dragStep(store, e.id, 1, to, true);
    store.getState().endGesture();
    const s = store.getState();
    expect(layerOf(levelDoc(s), e.id).motion!.keys[1].frame).toBe(e.frames[6]);
    expect(s.history.past).toHaveLength(1);
  });

  test('to a step; ✕ keeps the current frame’s state', () => {
    const e = evolving(10);
    const store = storeOf(e.doc);
    on(store, e.frames[9]);
    store.getState().apply(translateLayers(frameDoc(store.getState()), [e.id], 90, 0));
    goToStep(store, e.id, 0);
    expect(store.getState().frame).toBe(e.frames[0]);
    on(store, e.frames[5]); // 5/9 of the way
    stopEvolution(store, e.id);
    const l = layerOf(levelDoc(store.getState()), e.id);
    expect(l.motion).toBeNull();
    expect(l.t.x).toBeCloseTo(150);
  });
});
