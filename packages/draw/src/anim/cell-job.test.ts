import { describe, expect, it } from 'vitest';
import { makeInk } from '../layers.js';
import { blob, withRects } from '../test-support.js';
import type { Asset, DrawDocument, Id } from '../types.js';
import { applyCellJob, cellJob } from './cell-job.js';
import { FLATTEN_AT, stampFrames } from './cells.js';
import { deleteFrames } from './frames.js';
import { cellRender } from './render-job.js';
import { animated, framesLayer, ids, withText } from './test-support.js';

const png: Asset = { mime: 'image/png', w: 800, h: 800, bytes: 500 };
const stamped = (d: DrawDocument, frame: Id, n: number) => {
  const f = framesLayer(d);
  for (let i = 0; i < n; i++) d = stampFrames(d, f.id, [frame], makeInk(d, { x: 0, y: 0 }), 'over');
  return d;
};

describe('what to render after a step', () => {
  it('nothing for a still project, a step that changes nothing, a cell under 32 stamps', () => {
    const d = animated(2);
    expect(cellJob(withRects(1), withRects(2))).toBeNull();
    expect(cellJob(d, d)).toBeNull();
    expect(cellJob(d, stamped(d, ids(d)[0], FLATTEN_AT - 1))).toBeNull();
  });

  it('a cell of 32 stamps: flattened by its picture', () => {
    const d0 = animated(2);
    const [a] = ids(d0);
    const d = stamped(d0, a, FLATTEN_AT);
    const job = cellJob(d0, d)!;
    const f = framesLayer(d);
    const render = cellRender(d, f, d.timeline!.frames[0], f.cells[a]);
    expect(job).toEqual({ kind: 'flatten', cells: [{ layer: f.id, frame: a, cell: f.cells[a], render }] });
    expect(job.cells[0].render.groups[0].recipe.steps[0]).toMatchObject({ kind: 'cell', base: { from: 'blank' } });
    expect(job.cells[0].render.groups[0].recipe.steps[0]).toHaveProperty('stamps.length', FLATTEN_AT);
    const flat = applyCellJob(d, job, [{ id: blob('f'), meta: png }]);
    expect(framesLayer(flat).cells[a]).toEqual({ base: { from: 'flat', asset: blob('f') }, stamps: [] });
    expect(flat.assets[blob('f')]).toEqual(png);
  });

  it('down to one frame: still, its cells rendered first (none to render: still at once)', () => {
    const d0 = withText(animated(2));
    const [a, b] = ids(d0);
    const d1 = stamped(d0, a, 1);
    const one = deleteFrames(d1, [b]);
    const f = framesLayer(one);
    const job = cellJob(d1, one)!;
    const render = cellRender(one, f, one.timeline!.frames[0], f.cells[a]);
    expect(job).toEqual({ kind: 'still', cells: [{ layer: f.id, frame: a, cell: f.cells[a], render }] });
    const still = applyCellJob(one, job, [{ id: blob('d'), meta: png }]);
    expect(still.timeline).toBeNull();
    expect(still.layers[0]).toMatchObject({ kind: 'image', id: f.id, asset: blob('d') });
    const bare = deleteFrames(d0, [b]);
    const none = cellJob(d0, bare)!;
    expect(none).toEqual({ kind: 'still', cells: [] });
    expect(applyCellJob(bare, none, []).layers.map(l => l.kind)).toEqual(['text']);
  });

  it('a new animation of one frame stays animated (flattened past 32 stamps only)', () => {
    const one = animated(1);
    expect(cellJob(withRects(0), one)).toBeNull();
    expect(cellJob(one, stamped(one, ids(one)[0], 1))).toBeNull();
  });
});
