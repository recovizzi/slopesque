import { describe, expect, it } from 'vitest';
import { updateLayer } from '../layer-update.js';
import { makeInk, makeShape } from '../layers.js';
import { blob } from '../test-support.js';
import type { Cell, DrawDocument, FramesLayer } from '../types.js';
import { stampFrames } from './cells.js';
import { cellRender } from './render-job.js';
import { animated, framesLayer, ids } from './test-support.js';

/** The animation with its layer placed, turned, faded, masked, with effects, a span and a size of its own. */
function placed(d: DrawDocument, w: number, h: number): DrawDocument {
  const f = framesLayer(d);
  const [a, b] = ids(d);
  return updateLayer(d, f.id, () => ({
    ...f,
    w,
    h,
    hidden: true,
    opacity: 0.4,
    t: { ...f.t, x: 120, y: 80, rotation: 30, scaleX: 2, scaleY: 0.5, flipX: true, flipY: true },
    mask: [{ op: 'erase', pts: [0, 0, 10, 10], size: 8, hardness: 1 }],
    effects: [{ kind: 'shadow', colour: '#000000ff', blur: 4, dx: 2, dy: 2 }],
    span: { from: a, to: b },
  }));
}

describe('a cell as a render job', () => {
  it('its layer w × h in whole pixels, centred on the layer origin; one group, the frame showing it', () => {
    const d = placed(animated(2), 101.4, 77);
    const f = framesLayer(d);
    const frame = d.timeline!.frames[1];
    const cell: Cell = { base: { from: 'blank' }, stamps: [] };
    const job = cellRender(d, f, frame, cell);
    expect(job.box).toEqual({ x: -50.5, y: -38.5, w: 101, h: 77 });
    expect(job.groups).toHaveLength(1);
    expect(job.groups[0].frames).toEqual([frame.id]);
    expect(job.groups[0].recipe.frame).toBe(frame);
    expect(job.groups[0].recipe.steps).toHaveLength(1);
    expect(cellRender(d, { ...f, w: 0.2, h: 0.4 }, frame, cell).box).toEqual({ x: -0.5, y: -0.5, w: 1, h: 1 });
  });

  it('the cell alone, unplaced: no transform, opacity, mask, effects, span or evolution of its layer', () => {
    const d = placed(animated(2), 300, 200);
    const f = framesLayer(d);
    const frame = d.timeline!.frames[0];
    const cell: Cell = { base: { from: 'flat', asset: blob('p') }, stamps: [] };
    const step = cellRender(d, f, frame, cell).groups[0].recipe.steps[0];
    if (step.kind !== 'cell') throw new Error('a cell step');
    const bare: FramesLayer = step.layer;
    expect(bare.t).toEqual({ ...f.t, x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, flipX: false, flipY: false });
    expect(bare).toMatchObject({ id: f.id, w: 300, h: 200, hidden: false, opacity: 1, mask: [], effects: [] });
    expect(bare).toMatchObject({ span: null, motion: null, source: f.source });
    expect(bare.cells).toEqual({ [frame.id]: cell });
    expect(bare.cells[frame.id]).toBe(cell);
    expect(step.base).toBe(cell.base);
    expect(f.t.rotation).toBe(30); // the document's layer is left as it is
  });

  it('its base, then its stamps in order with their modes (hidden ones left out)', () => {
    let d = animated(2);
    const f0 = framesLayer(d);
    const [a] = ids(d);
    d = stampFrames(d, f0.id, [a], makeInk(d, { x: 0, y: 0 }), 'over');
    d = stampFrames(
      d,
      f0.id,
      [a],
      makeShape(d, { shape: 'ellipse', w: 4, h: 4, strokeWidth: 1 }, { x: 5, y: 5 }),
      'erase',
    );
    d = stampFrames(d, f0.id, [a], { ...makeInk(d, { x: 1, y: 1 }), hidden: true }, 'over');
    const f = framesLayer(d);
    const cell = f.cells[a];
    const step = cellRender(d, f, d.timeline!.frames[0], cell).groups[0].recipe.steps[0];
    if (step.kind !== 'cell') throw new Error('a cell step');
    expect(cell.stamps).toHaveLength(3);
    expect(step.stamps.map(s => s.id)).toEqual(cell.stamps.slice(0, 2));
    expect(step.stamps.map(s => s.mode)).toEqual(['over', 'erase']);
    expect(step.stamps[0].element).toBe(d.stamps[cell.stamps[0]].element);
  });
});
