// The editor's levels: the commit funnel (an operation of a composition written back at its path, the project's 40
// layers), entering and leaving (the frame a composition shows, the parent fitted as one step), each level's memory,
// undo and redo taking the editor to their step's level, the three views and the project's frame for the host.
import {
  addLayer,
  addFrame,
  countLayers,
  framesOf,
  FULL_PROFILE,
  levelView,
  makeShape,
  PROJECT_LEVEL,
  setHidden,
  translateLayers,
  type CompLayer,
} from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { animatedDoc } from '../test/anim';
import { storeOf, withRects } from '../test/docs';
import { composed, smallRects, withShapes } from '../test/levels';
import { frameDoc, levelDoc, rootDoc, rootFrame } from './levels';

/** A project of three rectangles, the middle one in a composition « c » holding a composition « d » (one rectangle
 *  of it): `[c]`, `[c, d]`. */
function nested() {
  const base = smallRects(3);
  const one = composed(base, PROJECT_LEVEL, [base.layers[1].id]);
  const inner = withShapes(one.doc, [one.id], 2);
  const first = levelView(inner, [one.id])!.layers[0].id;
  const two = composed(inner, [one.id], [first]);
  return { doc: two.doc, c: one.id, d: two.id };
}

describe('the commit funnel', () => {
  test('an operation in a composition is built on its level and written back at its path', () => {
    const { doc, c, d } = nested();
    const store = storeOf(doc);
    expect(store.getState().enterLevel([c, d])).toBe(true);
    const s = store.getState();
    expect(s.level).toEqual([c, d]);
    const [a] = levelDoc(s).layers;
    expect(s.apply(translateLayers(frameDoc(s), [a.id], 30, 0))).toBe(true);
    const root = rootDoc(store.getState());
    expect(levelView(root, [c, d])!.layers[0].t.x).toBe(a.t.x + 30);
    expect(root.layers[0]).toBe(doc.layers[0]); // nothing else copied
    expect(store.getState().history.present.level).toEqual([c, d]);
  });

  test('a layer past the 40 of the whole project is refused with its notice; nothing changes', () => {
    let doc = smallRects(4);
    const comps: string[] = [];
    for (const l of doc.layers.slice()) {
      const r = composed(doc, PROJECT_LEVEL, [l.id]);
      doc = r.doc;
      comps.push(r.id);
    }
    for (const id of comps.slice(0, 3)) doc = withShapes(doc, [id], 9);
    doc = withShapes(doc, [comps[3]], 5);
    expect(countLayers(doc)).toBe(40);
    const store = storeOf(doc);
    store.getState().enterLevel([comps[3]]);
    const view = frameDoc(store.getState());
    const r = addLayer(
      view,
      makeShape(view, { shape: 'rect', w: 9, h: 9, strokeWidth: 1 }, { x: 0, y: 0 }),
      FULL_PROFILE,
    );
    expect(store.getState().apply(r, { adding: 'shape' })).toBe(false);
    expect(store.getState().notice).toEqual({
      kind: 'limit',
      refusal: { kind: 'allLayers', limit: 40, count: 40 },
      adding: 'shape',
    });
    expect(rootDoc(store.getState())).toBe(doc);
  });

  test('at the project, the same steps as ever: the result is the document', () => {
    const store = storeOf(withRects(2));
    const doc = rootDoc(store.getState());
    expect(frameDoc(store.getState())).toBe(doc);
    expect(levelDoc(store.getState())).toBe(doc);
    const next = setHidden(doc, doc.layers[0].id, true);
    store.getState().apply(next);
    expect(rootDoc(store.getState())).toBe(next);
  });
});

describe('entering and leaving a composition', () => {
  test('entering shows the frame the composition shows at its parent’s, no layer chosen', () => {
    let doc = animatedDoc(1);
    doc = withShapes(doc, PROJECT_LEVEL, 1);
    for (let i = 0; i < 3; i++) {
      const r = addFrame(doc, framesOf(doc)[i].id, FULL_PROFILE);
      if (r.ok) doc = r.doc;
    }
    const shape = doc.layers.at(-1)!.id;
    const { doc: withComp, id } = composed(doc, PROJECT_LEVEL, [shape]);
    const store = storeOf(withComp);
    const frames = framesOf(withComp);
    store.getState().set({ frame: frames[2].id, frameKeys: { a: frames[2].id, b: frames[2].id } });
    store.getState().select([id]);
    store.getState().enterLevel([id]);
    const comp = withComp.layers.find((l): l is CompLayer => l.id === id)!;
    const s = store.getState();
    expect(s.frame).toBe(comp.timeline.frames[2].id);
    expect(s.frameKeys).toEqual({ a: s.frame, b: s.frame });
    expect(s.selection).toEqual([]);
    expect(rootFrame(s)).toBe(frames[2].id); // the host's frame stays the project's
  });

  test('each level’s frame, scope and chosen layers come back with it', () => {
    const { doc, c, d } = nested();
    const store = storeOf(doc);
    const top = doc.layers.map(l => l.id);
    store.getState().select([top[0]]);
    store.getState().set({ scope: 'all' });
    store.getState().enterLevel([c]);
    expect(store.getState().scope).toBe('selection');
    const inC = levelDoc(store.getState()).layers.map(l => l.id);
    store.getState().select([inC[1]]);
    store.getState().set({ scope: 'frame' });
    store.getState().enterLevel([c, d]);
    expect(store.getState().leaveLevel()).toBe(true);
    expect(store.getState().level).toEqual([c]);
    expect(store.getState().selection).toEqual([inC[1]]);
    expect(store.getState().scope).toBe('frame');
    store.getState().leaveLevel();
    expect(store.getState().level).toEqual(PROJECT_LEVEL);
    expect(store.getState().selection).toEqual([top[0]]);
    expect(store.getState().scope).toBe('all');
    expect(store.getState().leaveLevel()).toBe(false);
  });

  test('entering and leaving are no steps; leaving a still project for an animated composition fits it, one step', () => {
    const base = smallRects(2);
    const { doc, id } = composed(base, PROJECT_LEVEL, [base.layers[0].id]);
    const store = storeOf(doc);
    store.getState().enterLevel([id]);
    expect(store.getState().history.past).toHaveLength(0);
    const view = levelDoc(store.getState());
    const r = addFrame(view, framesOf(view)[0].id, FULL_PROFILE);
    store.getState().apply(r, { on: 'level' });
    expect(store.getState().history.past).toHaveLength(1);
    store.getState().leaveLevel();
    const s = store.getState();
    expect(rootDoc(s).timeline?.frames).toHaveLength(2); // the project became animated
    expect(s.history.past).toHaveLength(2);
    expect(s.history.present.level).toEqual(PROJECT_LEVEL);
    expect(s.frame).toBe(framesOf(rootDoc(s))[0].id);
    s.undo(); // the fit, at the project
    expect(store.getState().level).toEqual(PROJECT_LEVEL);
    expect(rootDoc(store.getState()).timeline).toBeNull();
    store.getState().undo(); // the frame added, in the composition: the editor goes there
    expect(store.getState().level).toEqual([id]);
    expect(framesOf(levelDoc(store.getState()))).toHaveLength(1);
  });

  test('a path that does not exist, or the open one, is not entered', () => {
    const store = storeOf(withRects(1));
    expect(store.getState().enterLevel(['nope'])).toBe(false);
    expect(store.getState().enterLevel(PROJECT_LEVEL)).toBe(false);
  });
});

describe('undo and redo across levels', () => {
  test('undo from the project of a step made in a composition goes back into it; redo comes back', () => {
    const { doc, c, d } = nested();
    const store = storeOf(doc);
    store.getState().enterLevel([c, d]);
    const s = store.getState();
    const [a] = levelDoc(s).layers;
    s.apply(translateLayers(frameDoc(s), [a.id], 10, 0));
    store.getState().leaveLevel();
    store.getState().leaveLevel();
    expect(store.getState().level).toEqual(PROJECT_LEVEL);
    store.getState().undo();
    expect(store.getState().level).toEqual([c, d]);
    expect(levelDoc(store.getState()).layers[0].t.x).toBe(a.t.x);
    store.getState().enterLevel(PROJECT_LEVEL);
    store.getState().redo();
    expect(store.getState().level).toEqual([c, d]);
    expect(levelDoc(store.getState()).layers[0].t.x).toBe(a.t.x + 10);
  });

  test('undoing the composition made takes the editor where it still exists: the level above', () => {
    const base = smallRects(2);
    const store = storeOf(base);
    const s = store.getState();
    const { doc, id } = composed(base, PROJECT_LEVEL, [base.layers[0].id]);
    s.apply(doc);
    store.getState().enterLevel([id]);
    store.getState().undo();
    expect(store.getState().level).toEqual(PROJECT_LEVEL);
    expect(rootDoc(store.getState())).toBe(base);
  });
});
