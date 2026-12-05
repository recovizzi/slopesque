// An evolving layer edited through the store (add-draw-motion design.md § 6.2): the canvas' frame view, an edit on a
// step going to that step (or to every step with the scope « Toutes »), on another frame moving the whole motion so
// that no frame jumps, any other change there refused (`between`, its notice), a rotation gesture's turn reading the
// passage's sense and turns again.
import { setTransform, translateLayers, type DrawDocument, type Layer } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { storeOf } from '../test/docs';
import { evolving } from '../test/levels';
import { frameDoc, rootDoc } from './levels';
import type { EditorStore } from './store';

const layerOf = (doc: DrawDocument, id: string): Layer => doc.layers.find(l => l.id === id)!;

/** The ballon: from (100, 100) on frame 1 to (280, 100) on frame 10. */
function ballon() {
  const e = evolving(10);
  const store = storeOf(e.doc);
  const s = store.getState();
  s.set({ frame: e.frames[9], frameKeys: { a: e.frames[9], b: e.frames[9] } });
  s.apply(translateLayers(frameDoc(store.getState()), [e.id], 180, 0));
  return { ...e, store };
}

const at = (store: EditorStore, frame: string) => store.getState().set({ frame, frameKeys: { a: frame, b: frame } });

describe('editing a frame of an evolution', () => {
  test('the frame view shows the layer at its state there; an edit on a step goes to that step', () => {
    const { store, id, frames } = ballon();
    const keys = layerOf(rootDoc(store.getState()), id).motion!.keys;
    expect(keys.map(k => k.pose.t.x)).toEqual([100, 280]);
    at(store, frames[0]);
    expect(layerOf(frameDoc(store.getState()), id).t.x).toBe(100);
    at(store, frames[3]); // a third of the way, linear
    expect(layerOf(frameDoc(store.getState()), id).t.x).toBeCloseTo(160);
  });

  test('on another frame, a move goes to the whole motion: the frame shows what the gesture left, no frame jumps', () => {
    const { store, id, frames } = ballon();
    at(store, frames[3]);
    const shown = layerOf(frameDoc(store.getState()), id);
    expect(store.getState().apply(translateLayers(frameDoc(store.getState()), [id], 0, 50))).toBe(true);
    const keys = layerOf(rootDoc(store.getState()), id).motion!.keys;
    expect(keys.map(k => [k.pose.t.x, k.pose.t.y])).toEqual([
      [100, 150],
      [280, 150],
    ]);
    expect(layerOf(frameDoc(store.getState()), id).t).toMatchObject({ x: shown.t.x, y: shown.t.y + 50 });
    store.getState().undo();
    expect(layerOf(frameDoc(store.getState()), id).t.y).toBe(100);
  });

  test('on another frame, a change of colour is refused: its notice, nothing changes', () => {
    const { store, id, frames } = ballon();
    at(store, frames[4]);
    const before = rootDoc(store.getState());
    const view = frameDoc(store.getState());
    const green = { ...view, layers: view.layers.map(l => (l.id === id ? { ...l, fill: '#00ff00' } : l)) };
    expect(store.getState().apply(green)).toBe(false);
    expect(store.getState().notice?.refusal).toEqual({ kind: 'between' });
    expect(rootDoc(store.getState())).toBe(before);
  });

  test('on a step with the scope « Toutes », the colour goes to every step; the way stays', () => {
    const { store, id, frames } = ballon();
    at(store, frames[9]);
    store.getState().set({ scope: 'all' });
    const view = frameDoc(store.getState());
    store.getState().apply({ ...view, layers: view.layers.map(l => (l.id === id ? { ...l, fill: '#00ff00' } : l)) });
    const keys = layerOf(rootDoc(store.getState()), id).motion!.keys;
    expect(keys.map(k => (k.pose.kind === 'shape' ? k.pose.fill : null))).toEqual(['#00ff00', '#00ff00']);
    expect(keys.map(k => k.pose.t.x)).toEqual([100, 280]);
  });

  test('a rotation gesture on the Fin of a turn and a quarter to the right: clockwise, one turn, 90° more', () => {
    const { store, id, frames } = ballon();
    at(store, frames[9]);
    const view = frameDoc(store.getState());
    const t = layerOf(view, id).t;
    store.getState().apply(setTransform(view, id, { rotation: t.rotation + 90 }), { turned: 450 });
    const keys = layerOf(rootDoc(store.getState()), id).motion!.keys;
    expect(keys[0]).toMatchObject({ spin: 'cw', turns: 1 });
    expect(keys[1].pose.t.rotation).toBe(keys[0].pose.t.rotation + 90);
  });

  test('a turn of 45° to the left on the Fin: counter-clockwise, no turn', () => {
    const { store, id, frames } = ballon();
    at(store, frames[9]);
    const view = frameDoc(store.getState());
    store.getState().apply(setTransform(view, id, { rotation: 315 }), { turned: -45 });
    expect(layerOf(rootDoc(store.getState()), id).motion!.keys[0]).toMatchObject({ spin: 'ccw', turns: 0 });
  });
});
