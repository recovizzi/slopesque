// Several chosen layers moved, turned, resized or nudged on a frame (add-draw-motion decision 30; spec « Évolution :
// modifier entre deux étapes », scenario « Deux calques choisis »): the canvas reports one transform per layer (a
// multiple selection's members, each by its whole matrix), the editor makes them one operation; each evolving layer
// gets or changes its step on that frame exactly as alone, a chosen layer that does not evolve moves as before, one
// Annuler takes it all back.
import { framesOf, type DrawDocument, type Id, type Layer, type Transform } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { runCommand } from '../commands';
import { answerEvolveLength, evolve } from '../motion/start';
import { setTransforms } from '../snapping';
import { layerOf, storeOf } from '../test/docs';
import { smallRects } from '../test/levels';
import type { EditorStore } from './state';
import { frameDoc, levelDoc } from './levels';

/** Three rectangles, the first two evolving together over 10 frames (moved right on the Fin), all three chosen, the
 *  editor on frame `at`. */
function trio(at: number) {
  const still = smallRects(3);
  const store = storeOf(still);
  const ids = still.layers.map(l => l.id);
  const moving = ids.slice(0, 2);
  store.getState().select(moving);
  evolve(store, moving);
  answerEvolveLength(store, { count: 10, ms: 100 });
  const s = store.getState();
  s.apply(
    setTransforms(
      frameDoc(s),
      moving.map(id => ({ id, t: { ...layerOf(frameDoc(s), id).t, x: 600 } })),
    ),
  );
  const frames = framesOf(levelDoc(store.getState())).map(f => f.id);
  store.getState().set({ frame: frames[at], frameKeys: { a: frames[at], b: frames[at] } });
  store.getState().select(ids);
  return { store, ids, moving, still: ids[2], frames };
}

const level = (store: EditorStore) => levelDoc(store.getState());
const shownT = (store: EditorStore, id: Id) => layerOf(frameDoc(store.getState()), id).t;
const stepFrames = (doc: DrawDocument, id: Id) => layerOf(doc, id).motion?.keys.map(k => k.frame) ?? [];

/** The chosen layers' transforms after a gesture on the canvas: `f` of each one's shown transform. */
function gesture(store: EditorStore, ids: readonly Id[], f: (t: Transform) => Transform, turned: number | null = null) {
  const view = frameDoc(store.getState());
  const changes = ids.map(id => ({ id, t: f(layerOf(view, id).t) }));
  return store.getState().apply(setTransforms(view, changes), { turned });
}

/** Each evolving layer's steps but the one on `frame` are its steps before. */
function othersKept(before: DrawDocument, after: DrawDocument, ids: readonly Id[], frame: Id) {
  for (const id of ids) {
    const was = layerOf(before, id).motion!.keys;
    expect(layerOf(after, id).motion!.keys.filter(k => k.frame !== frame)).toEqual(was.filter(k => k.frame !== frame));
  }
}

describe('several chosen layers between two steps', () => {
  test('dragged 50 px down: each evolving one gets its step there, Débuts and Fins kept; the still one moves', () => {
    const { store, ids, moving, still, frames } = trio(4);
    const before = level(store);
    const was = ids.map(id => shownT(store, id));
    expect(gesture(store, ids, t => ({ ...t, y: t.y + 50 }))).toBe(true);
    for (const id of moving) expect(stepFrames(level(store), id)).toEqual([frames[0], frames[4], frames[9]]);
    othersKept(before, level(store), moving, frames[4]);
    ids.forEach((id, i) => expect(shownT(store, id)).toMatchObject({ x: was[i].x, y: was[i].y + 50 }));
    expect(layerOf(level(store), still).motion).toBeNull();
    store.getState().undo();
    expect(level(store)).toBe(before);
  });

  test('turned 30° around their centre: each step turned, its way read again; one step back', () => {
    const { store, moving, frames } = trio(4);
    const past = store.getState().history.past.length;
    const c = { x: 300, y: 100 };
    const turn = (t: Transform): Transform => {
      const a = Math.PI / 6;
      const [dx, dy] = [t.x - c.x, t.y - c.y];
      const x = c.x + dx * Math.cos(a) - dy * Math.sin(a);
      const y = c.y + dx * Math.sin(a) + dy * Math.cos(a);
      return { ...t, x, y, rotation: (t.rotation + 30) % 360 };
    };
    expect(gesture(store, moving, turn, 30)).toBe(true);
    for (const id of moving) {
      const keys = layerOf(level(store), id).motion!.keys;
      expect(keys.map(k => k.frame)).toEqual([frames[0], frames[4], frames[9]]);
      expect(keys[1].pose.t.rotation).toBeCloseTo(30, 6);
      expect(keys.slice(0, 2).map(k => [k.spin, k.turns])).toEqual([
        ['cw', 0],
        ['ccw', 0],
      ]);
    }
    expect(store.getState().history.past).toHaveLength(past + 1);
  });

  test('resized: each step holds its own size there', () => {
    const { store, moving } = trio(6);
    gesture(store, moving, t => ({ ...t, scaleX: t.scaleX * 2, scaleY: t.scaleY * 2 }));
    for (const id of moving) expect(layerOf(level(store), id).motion!.keys[1].pose.t.scaleX).toBeCloseTo(2, 9);
  });

  test('nudged by the arrows: one step put on the first press, changed by the next; one Annuler', () => {
    const { store, ids, moving, frames } = trio(4);
    const before = level(store);
    const past = store.getState().history.past.length;
    runCommand({ kind: 'nudge', dx: 0, dy: 10 }, store);
    runCommand({ kind: 'nudge', dx: 0, dy: 10 }, store);
    store.getState().endGesture();
    for (const id of moving) {
      const keys = layerOf(level(store), id).motion!.keys;
      expect(keys.map(k => k.frame)).toEqual([frames[0], frames[4], frames[9]]);
      expect(keys[1].pose.t.y).toBeCloseTo(layerOf(before, id).t.y + 20, 9);
    }
    expect(layerOf(level(store), ids[2]).t.y).toBe(layerOf(before, ids[2]).t.y + 20);
    expect(store.getState().history.past).toHaveLength(past + 1);
    store.getState().undo();
    expect(level(store)).toBe(before);
  });
});

describe('several chosen layers on a step', () => {
  test('dragged on the Fin: each Fin moves, no step added', () => {
    const { store, moving, frames } = trio(9);
    gesture(store, moving, t => ({ ...t, y: t.y + 50 }));
    for (const id of moving) {
      const keys = layerOf(level(store), id).motion!.keys;
      expect(keys.map(k => k.frame)).toEqual([frames[0], frames[9]]);
      expect(keys.map(k => k.pose.t.y)).toEqual([100, 150]);
    }
  });

  test('with « Toutes », dragged between two steps: every step of each moves, none added', () => {
    const { store, moving } = trio(4);
    store.getState().set({ scope: 'all' });
    gesture(store, moving, t => ({ ...t, y: t.y + 50 }));
    for (const id of moving) {
      const l: Layer = layerOf(level(store), id);
      expect(l.motion!.keys.map(k => k.pose.t.y)).toEqual([150, 150]);
    }
  });
});
