// « Aussi sur »: after a stroke, a mix or a delay on fewer frames than the selection or the strip, the same action on
// the frames that miss — one step each, nothing copied, the touched frames flashed; the offer dropped by the next
// change of the document.
import { makeText, type DrawDocument } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { animated, frameIds, framesLayer } from '../test/anim';
import { plus } from '../test/docs';
import { bench } from '../test/tools';
import { brushTool } from '../tools/brush';
import { setScopeDelay } from './actions';
import { alsoOptions, flashWords, runReapply } from './reapply';

const cellsOf = (doc: DrawDocument) => {
  const l = doc.layers.find(x => x.kind === 'frames');
  if (l?.kind !== 'frames') throw new Error('frames');
  return l.cells;
};
const line = [
  { x: 10, y: 10 },
  { x: 60, y: 40 },
];

function stroke(scope: 'frame' | 'selection' | 'all') {
  const doc = animated(24);
  const f = frameIds(doc);
  const b = bench(brushTool, doc);
  const s = b.store.getState();
  s.select([framesLayer(doc)]);
  s.set({ frame: f[4], frameKeys: { a: f[7], b: f[19] }, scope });
  b.drag(line);
  return { b, f };
}

describe('after a stroke', () => {
  test('scope Toutes: a stroke on every frame, one step, the selection unchanged, nothing to add', () => {
    const { b, f } = stroke('all');
    const cells = cellsOf(b.doc());
    expect(f.every(id => cells[id].stamps.length === 1)).toBe(true);
    expect(b.store.getState().frameKeys).toEqual({ a: f[7], b: f[19] });
    expect(b.store.getState().reapply).toBeNull();
    b.store.getState().undo();
    expect(cellsOf(b.doc())[f[0]].stamps).toHaveLength(0);
  });

  test('scope Image on frame 5 of a selection 8 → 20: the selection, then all; the same stamp, one step each', () => {
    const { b, f } = stroke('frame');
    const s = () => b.store.getState();
    const first = cellsOf(b.doc())[f[4]].stamps[0];
    expect(Object.keys(b.doc().stamps)).toEqual([first]);
    const o = alsoOptions(b.doc(), s().reapply!, s());
    expect(o.selection).toEqual(f.slice(7, 20));
    expect(o.all).toHaveLength(23);
    expect(runReapply(b.store, 'selection')).toBe(true);
    const cells = cellsOf(b.doc());
    expect(f.slice(7, 20).every(id => cells[id].stamps.join() === first)).toBe(true);
    expect(cells[f[0]].stamps).toHaveLength(0);
    expect(Object.keys(b.doc().stamps)).toEqual([first]); // no copy
    expect(s().flash?.frames).toEqual(f.slice(7, 20));
    expect(flashWords(s().flash!.frames.length)).toBe('13 images');
    // « toutes » is still offered for what is left
    expect(alsoOptions(b.doc(), s().reapply!, s()).selection).toBeNull();
    expect(runReapply(b.store, 'all')).toBe(true);
    expect(cellsOf(b.doc())[f[23]].stamps).toEqual([first]);
    expect(s().reapply).toBeNull();
    // one undo takes back the last reapply only
    s().undo();
    expect(cellsOf(b.doc())[f[23]].stamps).toHaveLength(0);
    expect(cellsOf(b.doc())[f[8]].stamps).toEqual([first]);
  });

  test('undo of a reapply on the selection removes the stamp from those frames only', () => {
    const { b, f } = stroke('frame');
    runReapply(b.store, 'selection');
    b.store.getState().undo();
    const cells = cellsOf(b.doc());
    expect(cells[f[4]].stamps).toHaveLength(1);
    expect(cells[f[8]].stamps).toHaveLength(0);
  });

  test('the next change drops the offer', () => {
    const { b } = stroke('frame');
    expect(b.store.getState().reapply).not.toBeNull();
    b.drag(line);
    expect(b.store.getState().reapply).not.toBeNull(); // the new stroke's own offer
    b.store.getState().undo();
    expect(b.store.getState().reapply).toBeNull();
  });

  test('a selection of one frame (no selection beyond the action): only « toutes »', () => {
    const doc = animated(5);
    const f = frameIds(doc);
    const b = bench(brushTool, doc);
    b.store.getState().select([framesLayer(doc)]);
    b.store.getState().set({ frame: f[1], frameKeys: { a: f[1], b: f[1] } });
    b.drag(line);
    const s = b.store.getState();
    const o = alsoOptions(b.doc(), s.reapply!, s);
    expect(o.selection).toBeNull();
    expect(o.all).toEqual([f[0], ...f.slice(2)]);
  });
});

describe('after « Durée… » and « Mixer dans l’animation »', () => {
  test('a delay is offered on the other frames, the same duration', () => {
    const doc = animated(6);
    const b = bench(brushTool, doc);
    const f = frameIds(doc);
    b.store.getState().set({ frame: f[1], frameKeys: { a: f[1], b: f[3] }, scope: 'frame' });
    expect(setScopeDelay(b.store, 250)).toBe(true);
    expect(b.store.getState().reapply).toMatchObject({ kind: 'delay', ms: 250 });
    runReapply(b.store, 'selection');
    expect(b.doc().timeline!.frames.map(x => x.ms)).toEqual([100, 250, 250, 250, 100, 100]);
    runReapply(b.store, 'all');
    expect(b.doc().timeline!.frames.every(x => x.ms === 250)).toBe(true);
  });

  test('a mix keeps its stamp for the other frames', async () => {
    const t = makeText(
      animated(6),
      { text: 'A', font: 'inter', size: 40, weight: 400, italic: false, align: 'left' },
      { x: 100, y: 100 },
    );
    const doc = plus(animated(6), t);
    const { mixInto } = await import('./layer-frames');
    const { addedStamps } = await import('@slopesque/draw');
    const f = frameIds(doc);
    const next = mixInto(doc, [t.id], f.slice(0, 2));
    const added = addedStamps(doc, next);
    expect(added).toHaveLength(1);
    expect(added[0].stamps).toHaveLength(1);
  });
});
