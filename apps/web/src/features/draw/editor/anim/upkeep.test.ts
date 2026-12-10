// What the model asks after a step (add-draw-app 4.6): a cell reaching 32 stamps is flattened — its picture rendered,
// kept as a blob, made its base —, an animation down to one frame becomes still; both within the step that caused
// them (one undo goes back before it), never after an undo.
import { deleteFrames, makeShape, stampFrames, FLATTEN_AT, type DrawDocument, type RenderJob } from '@slopesque/draw';
import { describe, expect, test, vi } from 'vitest';
import { animatedDoc } from '../test/anim';
import { storeOf } from '../test/docs';
import { fakeRenderer } from '../test/fake-engine';
import { watchUpkeep } from './upkeep';

const settled = () => new Promise(r => setTimeout(r, 20));
/** Waits (running time, not a fixed sleep: a loaded machine may be slow) until `ok` holds. */
const until = (ok: () => void) => vi.waitFor(ok, { timeout: 5000, interval: 10 });

function stamped(doc: DrawDocument, n: number): DrawDocument {
  const layer = doc.layers.find(l => l.kind === 'frames')!.id;
  const frame = doc.timeline!.frames[0]!.id;
  const dot = makeShape(doc, { shape: 'ellipse', w: 4, h: 4, strokeWidth: 1 }, { x: 10, y: 10 });
  let d = doc;
  for (let i = 0; i < n; i++) d = stampFrames(d, layer, [frame], dot, 'over');
  return d;
}

/** The cell a job renders alone: its step (a cell of an animated layer, unplaced) and its box. */
function renderedCell(job: RenderJob) {
  expect(job.groups).toHaveLength(1);
  const step = job.groups[0]!.recipe.steps[0];
  if (step?.kind !== 'cell') throw new Error('not a cell');
  expect(step.layer.t).toMatchObject({ x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 });
  return step;
}

function firstCell(d: DrawDocument) {
  const l = d.layers.find(x => x.kind === 'frames');
  return l?.kind === 'frames' ? Object.values(l.cells)[0] : undefined;
}

describe('the animation upkeep', () => {
  test('a cell of 32 stamps is flattened within its step; an undo does not flatten it again', async () => {
    const { renderer, jobs } = fakeRenderer();
    const start = stamped(animatedDoc(2), FLATTEN_AT - 1);
    const store = storeOf(start, undefined, renderer);
    const stop = watchUpkeep(store);
    store.getState().apply(stamped(start, 1));
    await until(() => expect(firstCell(store.getState().history.present.doc)?.base.from).toBe('flat'));
    const doc = store.getState().history.present.doc;
    const cell = firstCell(doc);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]!.type).toBe('image/png');
    expect(jobs[0]!.job.box).toEqual({ x: -400, y: -400, w: 800, h: 800 });
    expect(renderedCell(jobs[0]!.job).stamps).toHaveLength(FLATTEN_AT);
    expect(cell?.base.from).toBe('flat');
    expect(cell?.stamps).toEqual([]);
    expect(Object.keys(doc.stamps)).toHaveLength(0);
    const asset = cell?.base.from === 'flat' ? cell.base.asset : '';
    expect(store.getState().blobs.has(asset)).toBe(true);
    expect(doc.assets[asset]?.mime).toBe('image/png');
    store.getState().undo(); // back before the 32nd stamp, in one step
    await settled();
    expect(store.getState().history.present.doc).toBe(start);
    expect(jobs).toHaveLength(1);
    stop();
  });

  test('an animation down to one frame becomes still, within the deletion', async () => {
    const { renderer, jobs } = fakeRenderer();
    const start = stamped(animatedDoc(2), 1);
    const store = storeOf(start, undefined, renderer);
    const stop = watchUpkeep(store);
    store.getState().apply(deleteFrames(start, [start.timeline!.frames[1]!.id]));
    await until(() => expect(store.getState().history.present.doc.timeline).toBeNull());
    const doc = store.getState().history.present.doc;
    expect(doc.timeline).toBeNull();
    expect(doc.layers.map(l => l.kind)).toEqual(['image']);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]!.type).toBe('image/png');
    expect(renderedCell(jobs[0]!.job).stamps).toHaveLength(1);
    store.getState().undo();
    expect(store.getState().history.present.doc).toBe(start);
    stop();
  });

  test('a new animation of one frame stays animated', async () => {
    const { renderer, jobs } = fakeRenderer();
    const store = storeOf(animatedDoc(1), undefined, renderer);
    const stop = watchUpkeep(store);
    store.getState().apply(stamped(store.getState().history.present.doc, 1));
    await settled();
    expect(store.getState().history.present.doc.timeline?.frames).toHaveLength(1);
    expect(jobs).toHaveLength(0);
    stop();
  });
});
