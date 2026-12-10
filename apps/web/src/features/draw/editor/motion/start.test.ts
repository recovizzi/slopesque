// The evolution's actions on the store (spec « Évolution : faire évoluer un calque », « le bandeau et les étapes »):
// « Faire évoluer » on the strip's selection (the editor on the « Fin », the layer chosen), otherwise the window « Faire
// évoluer » every time (a still project animated, the frames after the « Début » reused, the missing ones added at the
// end), a selection of fewer than 3 frames asking « Ajouter des images » (added frames, or kept), the ease remembered,
// a step dragged as one step, the evolution stopped keeping the current frame's state.
import { evolveStart, framesOf, FULL_PROFILE, makeShape, translateLayers, type DrawDocument } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { animatedDoc } from '../test/anim';
import { layerOf, plus, storeOf } from '../test/docs';
import { evolving, smallRects } from '../test/levels';
import { frameDoc, frameIndexOf, levelDoc, rootDoc } from '../store/levels';
import type { EditorStore } from '../store/state';
import {
  answerEvolve,
  answerEvolveLength,
  dragStep,
  evolve,
  evolvePlan,
  evolveWords,
  framesToAdd,
  goToStep,
  setPassageOf,
  stopEvolution,
} from './start';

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
    expect(evolve(store, [id])).toBe(true);
    const s = store.getState();
    expect(layerOf(rootDoc(s), id).motion!.keys.map(k => k.frame)).toEqual([frames[0], frames[19]]);
    expect(s.frame).toBe(frames[19]);
    expect(s.selection).toEqual([id]);
    expect(s.history.past.length).toBe(1);
  });

  test('without a strip’s selection, the window asks every time; nothing done before its answer', () => {
    const { store, id, frames } = withBallon(10);
    on(store, frames[3]);
    expect(evolve(store, [id])).toBe(false);
    expect(store.getState().ask).toEqual({ kind: 'evolveLength', layers: [id], from: frames[3] });
    expect(answerEvolveLength(store, null)).toBe(false);
    expect(store.getState().ask).toBeNull();
    expect(store.getState().history.past).toHaveLength(0);
  });

  test('a still project: the length asked makes it animated, the Début on the first, the Fin on the last', () => {
    const still = smallRects(1);
    const store = storeOf(still);
    const id = still.layers[0].id;
    evolve(store, [id]);
    expect(store.getState().ask).toEqual({ kind: 'evolveLength', layers: [id], from: null });
    expect(answerEvolveLength(store, { count: 10, ms: 100 })).toBe(true);
    const view = levelDoc(store.getState());
    expect(framesOf(view)).toHaveLength(10);
    expect(view.layers.some(l => l.kind === 'frames')).toBe(false);
    const keys = layerOf(view, id).motion!.keys;
    expect(keys.map(k => k.frame)).toEqual([framesOf(view)[0].id, framesOf(view)[9].id]);
    expect(frameIndexOf(store.getState())).toBe(9);
    expect(framesOf(view).every(f => f.ms === 100)).toBe(true);
  });

  test('the plan of a length: frames reused keep their delay, those added take the rate’s; said in the window', () => {
    const { store, frames } = withBallon(10);
    const view = levelDoc(store.getState());
    const at = evolveStart(view, frames[3], FULL_PROFILE)!;
    const fast = evolvePlan(view, at, 10, 40, FULL_PROFILE);
    expect(fast).toEqual({ wanted: 10, count: 10, added: 3, keeps: true });
    expect(evolveWords(at, fast)).toBe(
      'Images 4 → 13 : 3 images ajoutées à la fin de la frise ; les images existantes gardent leur durée',
    );
    expect(evolveWords(at, evolvePlan(view, at, 5, 100, FULL_PROFILE))).toBe('Images 4 → 8');
    expect(evolveWords(at, evolvePlan(view, at, 1, 100, FULL_PROFILE))).toBe('Images 4 → 5'); // 2 at least
    const still = evolveStart(smallRects(1), null, FULL_PROFILE)!;
    expect(evolveWords(still, evolvePlan(smallRects(1), still, 25, 40, FULL_PROFILE))).toBe(
      'Images 1 → 25 : le dessin devient une animation',
    );
    const full = animatedDoc(150);
    const end = evolveStart(full, framesOf(full)[149].id, FULL_PROFILE)!;
    expect(evolveWords(end, evolvePlan(full, end, 10, 100, FULL_PROFILE))).toBe(
      'Aucune image de plus ne tient dans la frise',
    );
    const near = animatedDoc(147);
    const last = evolveStart(near, framesOf(near)[140].id, FULL_PROFILE)!;
    const cut = evolvePlan(near, last, 20, 100, FULL_PROFILE);
    expect(cut).toMatchObject({ wanted: 20, count: 10, added: 3 });
    expect(evolveWords(last, cut)).toBe(
      'Images 141 → 150 : 3 images ajoutées à la fin de la frise ; la frise n’en tient pas plus',
    );
  });

  test('three layers in turn, a length each: the frames after the Début reused, added only past the end', () => {
    const still = smallRects(3);
    const store = storeOf(still);
    const [a, b, c] = still.layers.map(l => l.id);
    const each = (id: string, count: number) => {
      expect(evolve(store, [id])).toBe(false);
      expect(store.getState().ask?.kind).toBe('evolveLength');
      expect(answerEvolveLength(store, { count, ms: 100 })).toBe(true);
      return frameIds(levelDoc(store.getState()));
    };
    expect(each(a, 10)).toHaveLength(10);
    expect(each(b, 5)).toHaveLength(14); // from the Fin, frame 10: 4 frames more
    on(store, frameIds(levelDoc(store.getState()))[0]);
    const all = each(c, 5); // from frame 1: none
    expect(all).toHaveLength(14);
    const view = levelDoc(store.getState());
    expect([a, b, c].map(id => layerOf(view, id).motion!.keys.map(k => all.indexOf(k.frame)))).toEqual([
      [0, 9],
      [9, 13],
      [0, 4],
    ]);
    expect(store.getState().history.past).toHaveLength(3);
  });

  test('fewer than 3 frames covered: « Ajouter des images » asked, nothing changed yet', () => {
    const { store, id, frames } = withBallon(2);
    on(store, frames[0], frames[1]);
    expect(evolve(store, [id])).toBe(false);
    expect(store.getState().ask).toEqual({ kind: 'evolve', layers: [id], from: frames[0], to: frames[1], covers: 2 });
    expect(store.getState().history.past).toHaveLength(0);
  });

  test('« Ajouter » 1 s at 10 per second: 9 frames after the Début, the Fin on the last, one step', () => {
    const { store, id, frames } = withBallon(2);
    on(store, frames[0], frames[1]);
    evolve(store, [id]);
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
    evolve(store, [id]);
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
