// Deleting the frames of two consecutive steps at once (add-draw-motion design.md § 6.3): a step slides toward its
// neighbour, so the « Fin » whose neighbour went too must land on the frame left nearest to it — the evolution is
// not lost while frames between the surviving steps still hold motion.
import { describe, expect, it } from 'vitest';
import { FULL_PROFILE } from '../profile.js';
import { deleteFrames, everyOtherFrame, keepFrames } from './frames.js';
import { evolve, level, redRect } from './motion-test-support.js';
import { layerAt } from './motion.js';
import type { PoseOf } from '../types.js';

const spec = (x: number) => ({ edit: (p: PoseOf<'shape'>) => ({ ...p, t: { ...p.t, x } }) });

describe('deleting two consecutive steps with the frames between them', () => {
  it('steps 0, 5, 10 and frames 5 → 10 deleted: the evolution goes on over frames 0 → 4', () => {
    const { doc, f } = level(15, (d, ids) =>
      evolve(redRect(d), [
        { frame: ids[0], ease: 'linear', ...spec(0) },
        { frame: ids[5], ease: 'linear', ...spec(500) },
        { frame: ids[10], ease: 'linear', ...spec(1000) },
      ]),
    );
    const next = deleteFrames(doc, f.slice(5, 11));
    const layer = next.layers[next.layers.length - 1];
    expect(layer.motion?.keys.map(k => k.frame)).toEqual([f[0], f[4]]);
    expect(layerAt(next, layer, 4).t.x).toBe(1000);
    expect(layerAt(next, layer, 0).t.x).toBe(0);
  });

  it('« Garder seulement » frames 1 → 4 of steps 0, 5, 10: the evolution survives there as it does with two steps', () => {
    const { doc, f } = level(15, (d, ids) =>
      evolve(redRect(d), [
        { frame: ids[0], ease: 'linear', ...spec(0) },
        { frame: ids[5], ease: 'linear', ...spec(500) },
        { frame: ids[10], ease: 'linear', ...spec(1000) },
      ]),
    );
    const next = keepFrames(doc, f.slice(1, 5));
    const layer = next.layers[next.layers.length - 1];
    expect(layer.motion?.keys).toHaveLength(2);
  });

  it('a step that stays still stops the « Fin »: steps 0, 5, 10 and frames 6 → 10 deleted', () => {
    const { doc, f } = level(15, (d, ids) =>
      evolve(redRect(d), [
        { frame: ids[0], ease: 'linear', ...spec(0) },
        { frame: ids[5], ease: 'linear', ...spec(500) },
        { frame: ids[10], ease: 'linear', ...spec(1000) },
      ]),
    );
    const next = deleteFrames(doc, f.slice(6, 11));
    const layer = next.layers[next.layers.length - 1];
    expect(layer.motion?.keys.map(k => k.frame)).toEqual([f[0], f[5]]);
    expect(layerAt(next, layer, 5).t.x).toBe(500);
  });

  it('« Une image sur deux »: a « Fin » landing where the step before it slid keeps that frame, as before', () => {
    const { doc, f } = level(5, (d, ids) =>
      evolve(redRect(d), [
        { frame: ids[0], ease: 'linear', ...spec(0) },
        { frame: ids[1], ease: 'linear', ...spec(500) },
        { frame: ids[3], ease: 'linear', ...spec(1000) },
      ]),
    );
    const next = everyOtherFrame(doc, f, FULL_PROFILE);
    const layer = next.layers[next.layers.length - 1];
    expect(layer.motion?.keys.map(k => k.frame)).toEqual([f[0], f[2]]);
    expect(layerAt(next, layer, 1).t.x).toBe(1000);
  });
});
