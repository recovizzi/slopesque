// « Garder seulement » one frame of an evolution (add-draw-motion design.md § 6.3): an evolution reduced to one frame
// stops, and the layer keeps the state that frame showed — not the state of a step that slid onto it.
import { describe, expect, it } from 'vitest';
import { keepFrames } from './frames.js';
import { evolve, level, redRect, top } from './motion-test-support.js';
import { layerAt } from './motion.js';
import type { PoseOf } from '../types.js';

const at = (x: number, rotation = 0) => ({
  ease: 'linear' as const,
  edit: (p: PoseOf<'shape'>) => ({ ...p, t: { ...p.t, x, rotation } }),
});

describe('« Garder seulement » one frame of an evolution', () => {
  it('a frame in the middle of the passage: the layer keeps what that frame showed', () => {
    const { doc, f } = level(11, (d, ids) =>
      evolve(redRect(d), [
        { frame: ids[0], ...at(0) },
        { frame: ids[10], ...at(1000, 90) },
      ]),
    );
    const shown = layerAt(doc, top(doc), 4);
    const next = keepFrames(doc, [f[4]]);
    expect(top(next).motion).toBeNull();
    expect(top(next).t).toEqual({ ...shown.t });
    expect(top(next).t.x).toBe(400);
  });

  it('a frame between two middle steps of three', () => {
    const { doc, f } = level(11, (d, ids) =>
      evolve(redRect(d), [
        { frame: ids[0], ...at(0) },
        { frame: ids[4], ...at(400) },
        { frame: ids[10], ...at(1000) },
      ]),
    );
    const next = keepFrames(doc, [f[7]]);
    expect(top(next).motion).toBeNull();
    expect(top(next).t.x).toBe(700);
  });

  it('a step’s own frame: the layer keeps that step’s state, as before', () => {
    const { doc, f } = level(11, (d, ids) =>
      evolve(redRect(d), [
        { frame: ids[0], ...at(0) },
        { frame: ids[4], ...at(400) },
        { frame: ids[10], ...at(1000) },
      ]),
    );
    for (const [i, x] of [
      [0, 0],
      [4, 400],
      [10, 1000],
    ])
      expect(top(keepFrames(doc, [f[i]])).t.x, `frame ${i + 1}`).toBe(x);
  });
});
