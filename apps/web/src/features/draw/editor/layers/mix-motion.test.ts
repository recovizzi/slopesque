// « Mixer » (Ctrl+E) of an evolving layer (spec « Composition : mixer et figer », scenario « Mixer un calque qui
// évolue »; add-draw-motion decision 38): whatever the current frame, the sources are baked into ONE animated layer
// that shows the WHOLE evolution frame by frame — each frame rendered with the evolving layer's state there — and no
// longer evolves; with two steps, three (a step put by a gesture between two), a group evolved together, the animated
// layer itself, inside a composition. The renderer only records what it is asked (the pixels are compared in Chromium).
import {
  framesOf,
  FULL_PROFILE,
  layerAt,
  makeText,
  translateLayers,
  type DrawDocument,
  type Id,
  type RenderJob,
} from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { composeLayers } from '../levels/actions';
import { answerEvolveLength, evolve } from '../motion/start';
import { frameDoc, levelDoc, rootDoc } from '../store/levels';
import type { EditorStore } from '../store/state';
import { layerOf, plus, storeOf } from '../test/docs';
import { fakeRenderer } from '../test/fake-engine';
import { evolving, smallRects } from '../test/levels';
import { runLayerCommand } from './actions';
import { mixLayers } from './mix';

const frameIds = (doc: DrawDocument) => framesOf(doc).map(f => f.id);
const on = (store: EditorStore, f: Id) => store.getState().set({ frame: f, frameKeys: { a: f, b: f } });

/** Every bake confirmed as it is asked. */
const confirming = (store: EditorStore) =>
  store.subscribe(s => {
    if (s.ask?.kind === 'bake') s.ask.answer(true);
  });

/** The layer `id` moved by `dx` on the frame `f` (a gesture: on a step, it changes it; between two, it puts one). */
function moveOn(store: EditorStore, f: Id, id: Id, dx: number) {
  on(store, f);
  store.getState().apply(translateLayers(frameDoc(store.getState()), [id], dx, 0));
}

function withText(doc: DrawDocument) {
  const t = makeText(
    doc,
    { text: 'LOL', font: 'inter', size: 40, weight: 400, italic: false, align: 'left' },
    { x: 400, y: 500 },
  );
  return { doc: plus(doc, t), id: t.id };
}

/** The baked job renders, on each frame of `before`, every evolving source at its state there: the whole evolution,
 *  not the current frame's state. */
function expectWholeEvolution(job: RenderJob, before: DrawDocument, evolvingIds: readonly Id[]) {
  const frames = frameIds(before);
  const xs = new Set<number>();
  frames.forEach((f, i) => {
    const group = job.groups.find(g => g.frames.includes(f));
    expect(group, `frame ${i + 1} rendered`).toBeTruthy();
    for (const id of evolvingIds) {
      const step = group!.recipe.steps.find(s => s.layer.id === id)!;
      const state = layerAt(before, layerOf(before, id), i);
      expect(step.layer.t.x).toBeCloseTo(state.t.x);
      xs.add(Math.round(step.layer.t.x));
    }
  });
  expect(xs.size).toBeGreaterThan(2); // it moves from frame to frame
}

/** One animated layer in place of the sources, no evolution left, a cell on every frame (shared by a group). */
function expectBaked(before: DrawDocument, after: DrawDocument, sources: readonly Id[], job: RenderJob) {
  expect(after.layers.some(l => sources.includes(l.id))).toBe(false);
  const baked = after.layers.filter(l => !before.layers.some(b => b.id === l.id));
  expect(baked).toHaveLength(1);
  const made = baked[0];
  if (made.kind !== 'frames') throw new Error(made.kind);
  expect(made.motion).toBeNull();
  for (const f of frameIds(after)) expect(made.cells[f]?.base.from).toBe('flat');
  expect(new Set(Object.values(made.cells).map(c => c.base.from === 'flat' && c.base.asset)).size).toBe(
    job.groups.length,
  );
}

describe('« Mixer » an evolving layer keeps its whole evolution', () => {
  test('two steps and a text, Ctrl+E on a middle frame: one animated layer, every frame its state; Annuler gives them back', async () => {
    const e = evolving(10);
    const { doc, id: text } = withText(e.doc);
    const { renderer, jobs } = fakeRenderer();
    const store = storeOf(doc, FULL_PROFILE, renderer);
    moveOn(store, e.frames[9], e.id, 300);
    on(store, e.frames[4]);
    const before = levelDoc(store.getState());
    confirming(store);
    store.getState().select([e.id, text]);
    runLayerCommand('mix', store);
    await expect.poll(() => levelDoc(store.getState()) !== before).toBe(true);
    const job = jobs[0].job;
    expectWholeEvolution(job, before, [e.id]);
    expectBaked(before, levelDoc(store.getState()), [e.id, text], job);
    expect(job.groups).toHaveLength(10);
    store.getState().undo();
    expect(levelDoc(store.getState())).toBe(before);
  });

  test('three steps — one put by a gesture between two —, with the animated layer', async () => {
    const e = evolving(12);
    const { renderer, jobs } = fakeRenderer();
    const store = storeOf(e.doc, FULL_PROFILE, renderer);
    moveOn(store, e.frames[11], e.id, 330);
    on(store, e.frames[5]);
    store.getState().apply(translateLayers(frameDoc(store.getState()), [e.id], 0, 120));
    const before = levelDoc(store.getState());
    expect(layerOf(before, e.id).motion!.keys).toHaveLength(3);
    const anim = before.layers.find(l => l.kind === 'frames')!.id;
    confirming(store);
    expect(await mixLayers(store, [anim, e.id])).toBe(true);
    expectWholeEvolution(jobs[0].job, before, [e.id]);
    expectBaked(before, levelDoc(store.getState()), [anim, e.id], jobs[0].job);
  });

  test('a group evolved together in a still project (it became animated) and a plain rectangle', async () => {
    const { renderer, jobs } = fakeRenderer();
    const still = smallRects(3);
    const store = storeOf(still, FULL_PROFILE, renderer);
    const ids = still.layers.map(l => l.id);
    store.getState().select(ids.slice(0, 2));
    evolve(store, ids.slice(0, 2));
    answerEvolveLength(store, { count: 10, ms: 100 });
    expect(levelDoc(store.getState()).timeline).not.toBeNull(); // a still project has no evolution
    store.getState().apply(translateLayers(frameDoc(store.getState()), ids.slice(0, 2), 200, 50));
    const before = levelDoc(store.getState());
    confirming(store);
    expect(await mixLayers(store, ids)).toBe(true);
    expectWholeEvolution(jobs[0].job, before, ids.slice(0, 2));
    expectBaked(before, levelDoc(store.getState()), ids, jobs[0].job);
  });

  test('inside a composition: baked in its level, the composition stays one', async () => {
    const { renderer, jobs } = fakeRenderer();
    const still = smallRects(2);
    const store = storeOf(still, FULL_PROFILE, renderer);
    const ids = still.layers.map(l => l.id);
    expect(composeLayers(store, ids)).toBe(true);
    store.getState().select([ids[0]]);
    evolve(store, [ids[0]]);
    answerEvolveLength(store, { count: 8, ms: 100 });
    store.getState().apply(translateLayers(frameDoc(store.getState()), [ids[0]], 250, 0));
    const before = levelDoc(store.getState());
    expect(store.getState().level).toHaveLength(1);
    confirming(store);
    expect(await mixLayers(store, ids)).toBe(true);
    expectWholeEvolution(jobs[0].job, before, [ids[0]]);
    expectBaked(before, levelDoc(store.getState()), ids, jobs[0].job);
    expect(rootDoc(store.getState()).layers.map(l => l.kind)).toEqual(['comp']);
  });
});
