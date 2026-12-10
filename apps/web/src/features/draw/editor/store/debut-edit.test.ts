// An evolving layer edited on its « Début » through the store (add-draw-motion design.md § 6.2; spec « Évolution :
// modifier entre deux étapes », decision 31): there the canvas shows the layer itself — its first step's state —, and
// the edit still goes to the « Début » étape, every passage computed again from it, exactly as an edit on the « Fin »
// goes to the Fin; on a frame before the « Début », the edit puts a new « Début » there. The layer keeps reflecting
// its first step (a document that does not is refused when it is opened again).
import {
  framesOf,
  FULL_PROFILE,
  makeShape,
  moveNode,
  parseDocument,
  recolour,
  setTransform,
  startMotion,
  translateLayers,
  updateLayer,
  type DrawDocument,
  type Id,
  type Layer,
  type Pose,
} from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { animatedDoc } from '../test/anim';
import { layerOf, plus, storeOf } from '../test/docs';
import { frameDoc, rootDoc } from './levels';
import type { EditorStore } from './state';

/** `count` rectangles 100 × 50 at (100, 100 + 100·i) in 10 frames, each evolving from frame `from[i]` to frame 10. */
function evolutions(from: readonly number[]) {
  let doc = animatedDoc(10);
  const ids: Id[] = [];
  for (const [i] of from.entries()) {
    const shape = makeShape(doc, { shape: 'rect', w: 100, h: 50, strokeWidth: 2 }, { x: 100, y: 100 + 100 * i });
    doc = plus(doc, shape);
    ids.push(shape.id);
  }
  const frames = framesOf(doc).map(f => f.id);
  for (const [i, id] of ids.entries()) {
    const r = startMotion(doc, id, frames[from[i]], frames[9], 'linear', FULL_PROFILE);
    if (!r.ok) throw new Error(r.refusal.kind);
    doc = r.doc;
  }
  return { store: storeOf(doc), ids, frames };
}

const at = (store: EditorStore, frame: Id) => store.getState().set({ frame, frameKeys: { a: frame, b: frame } });

/** The user's ballon: from (100, 100) on frame 1 to (280, 100) on frame 10 (its « Fin » moved on frame 10). */
function ballon(from = 0) {
  const e = evolutions([from]);
  at(e.store, e.frames[9]);
  e.store.getState().apply(translateLayers(frameDoc(e.store.getState()), [e.ids[0]], 180, 0));
  return { store: e.store, id: e.ids[0], frames: e.frames };
}

const keysOf = (store: EditorStore, id: Id) => layerOf(rootDoc(store.getState()), id).motion!.keys;
const placeOf = (store: EditorStore, id: Id) => keysOf(store, id).map(k => [k.pose.t.x, k.pose.t.y]);
/** The layer as the canvas shows it on `frame`. */
function shownOn(store: EditorStore, frame: Id, id: Id): Layer {
  at(store, frame);
  return layerOf(frameDoc(store.getState()), id);
}
/** The document opens again (each evolving layer reflects its first step). */
const opens = (store: EditorStore) => parseDocument(JSON.parse(JSON.stringify(rootDoc(store.getState())))).ok;
/** The edit `f` made on the canvas' frame view. */
const edit = (store: EditorStore, f: (v: DrawDocument) => DrawDocument, turned: number | null = null) =>
  store.getState().apply(f(frameDoc(store.getState())), { turned });

describe('moving the layer on its « Début »', () => {
  test('on the Fin (the control): the Fin étape moves, every frame between is computed again', () => {
    const { store, id, frames } = ballon();
    expect(placeOf(store, id)).toEqual([
      [100, 100],
      [280, 100],
    ]);
    expect(shownOn(store, frames[3], id).t.x).toBeCloseTo(160);
  });

  test('on the Début: the Début étape moves, no étape added, every frame between computed from it', () => {
    const { store, id, frames } = ballon();
    at(store, frames[0]);
    expect(edit(store, v => translateLayers(v, [id], 0, 60))).toBe(true);
    expect(placeOf(store, id)).toEqual([
      [100, 160],
      [280, 100],
    ]);
    expect(shownOn(store, frames[0], id).t).toMatchObject({ x: 100, y: 160 });
    expect(shownOn(store, frames[3], id).t.x).toBeCloseTo(160);
    expect(shownOn(store, frames[3], id).t.y).toBeCloseTo(140);
    expect(shownOn(store, frames[6], id).t.y).toBeCloseTo(120);
    expect(shownOn(store, frames[9], id).t).toMatchObject({ x: 280, y: 100 });
    expect(opens(store)).toBe(true);
  });

  test('undone, the old Début comes back; redone, the new one', () => {
    const { store, id, frames } = ballon();
    at(store, frames[0]);
    edit(store, v => translateLayers(v, [id], 0, 60));
    store.getState().undo();
    expect(placeOf(store, id)[0]).toEqual([100, 100]);
    expect(shownOn(store, frames[3], id).t.y).toBeCloseTo(100);
    store.getState().redo();
    expect(placeOf(store, id)[0]).toEqual([100, 160]);
    expect(shownOn(store, frames[3], id).t.y).toBeCloseTo(140);
  });

  test('a Début on frame 4: moved there, the passage computed from it', () => {
    const { store, id, frames } = ballon(3);
    at(store, frames[3]);
    edit(store, v => translateLayers(v, [id], 0, 60));
    expect(placeOf(store, id)).toEqual([
      [100, 160],
      [280, 100],
    ]);
    expect(shownOn(store, frames[6], id).t.y).toBeCloseTo(130);
    expect(opens(store)).toBe(true);
  });

  test('on a frame before the Début: a new Début put there, the old one a step (decision 31)', () => {
    const { store, id, frames } = ballon(3);
    at(store, frames[1]);
    edit(store, v => translateLayers(v, [id], 0, 60));
    expect(keysOf(store, id).map(k => k.frame)).toEqual([frames[1], frames[3], frames[9]]);
    expect(placeOf(store, id)).toEqual([
      [100, 160],
      [100, 100],
      [280, 100],
    ]);
    expect(shownOn(store, frames[2], id).t.y).toBeCloseTo(130);
    expect(opens(store)).toBe(true);
  });
});

describe('every evolving field edited on the « Début »', () => {
  const fields: [string, (v: DrawDocument, id: Id) => DrawDocument, number | null, (l: Layer | Pose) => unknown][] = [
    ['colour', (v, id) => recolour(v, [id], 'primary', '#00ff00ff'), null, l => (l.kind === 'shape' ? l.fill : 0)],
    ['size', (v, id) => setTransform(v, id, { scaleX: 2, scaleY: 2 }), null, l => l.t.scaleX],
    ['rotation', (v, id) => setTransform(v, id, { rotation: 90 }), 90, l => l.t.rotation],
    ['opacity', (v, id) => updateLayer(v, id, l => ({ ...l, opacity: 0.4 })), null, l => l.opacity],
  ];
  test.each(fields)(
    '%s: the Début étape holds it, the Fin keeps its own, the layer reflects it',
    (_, f, turned, of) => {
      const { store, id, frames } = ballon();
      const fin = of(shownOn(store, frames[9], id));
      at(store, frames[0]);
      edit(store, v => f(v, id), turned);
      const now = of(shownOn(store, frames[0], id));
      expect(now).not.toEqual(fin);
      const [start, end] = keysOf(store, id).map(k => of(k.pose));
      expect([start, end]).toEqual([now, fin]);
      expect(of(shownOn(store, frames[4], id))).not.toEqual(now);
      expect(opens(store)).toBe(true);
    },
  );

  test('the Points tool on the Début: a vector at every étape, the Début holding the point moved', () => {
    const { store, id, frames } = ballon();
    at(store, frames[0]);
    edit(store, v => moveNode(v, id, { item: id, sub: 0, node: 0 }, { x: -80, y: -40 }));
    const keys = keysOf(store, id);
    expect(keys.map(k => k.pose.kind)).toEqual(['vector', 'vector']);
    const [a, b] = keys.map(k => (k.pose.kind === 'vector' ? k.pose.items[0].subpaths[0].nodes[0].p : null));
    expect(a).toEqual({ x: -80, y: -40 });
    expect(b).not.toEqual(a);
    expect(opens(store)).toBe(true);
  });
});

describe('on the « Début », with the scope or several layers', () => {
  test('« Toutes »: every étape moved the same', () => {
    const { store, id, frames } = ballon();
    at(store, frames[0]);
    store.getState().set({ scope: 'all' });
    edit(store, v => translateLayers(v, [id], 0, 60));
    expect(placeOf(store, id)).toEqual([
      [100, 160],
      [280, 160],
    ]);
  });

  test('« Déplacer toute l’évolution »: every étape moved the same', () => {
    const { store, id, frames } = ballon();
    at(store, frames[0]);
    store.getState().set({ wholeMotion: true });
    edit(store, v => translateLayers(v, [id], 0, 60));
    expect(placeOf(store, id)).toEqual([
      [100, 160],
      [280, 160],
    ]);
  });

  test('two layers evolving together, both on their Début: each Début étape moves', () => {
    const { store, ids, frames } = evolutions([0, 0]);
    at(store, frames[0]);
    edit(store, v => translateLayers(v, ids, 0, 60));
    expect(ids.map(id => keysOf(store, id).map(k => k.pose.t.y))).toEqual([
      [160, 100],
      [260, 200],
    ]);
    expect(opens(store)).toBe(true);
  });

  test('one layer on its Début, another on its way there (the control): the Début étape moves', () => {
    const { store, ids, frames } = evolutions([3, 0]);
    at(store, frames[3]);
    edit(store, v => translateLayers(v, [ids[0]], 0, 60));
    expect(keysOf(store, ids[0]).map(k => k.pose.t.y)).toEqual([160, 100]);
  });
});
