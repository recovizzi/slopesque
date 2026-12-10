// Dragging the ◆ of the « Début » or of the « Fin » outward along the span bar lengthens the evolution (design.md § 5:
// « un ◆ du bout glissé » re-spreads the ease over the new length). Like every other way of lengthening it — a step put
// before the « Début » or after the « Fin » (decision 31), « Enchaîner », « Faire évoluer » (decision 27) — the layer
// must stay visible over its whole evolution: its span covers the step's new frame.
import { describe, expect, it } from 'vitest';
import { evolve, level, redRect, top } from '../anim/motion-test-support.js';
import { layerAt, stepIndices } from '../anim/motion.js';
import { setSpan } from '../anim/still.js';
import { visibleAt } from '../anim/timeline.js';
import { moveStep } from './motion.js';

/** A balloon crossing from frame 3 to frame 10 of 20 frames, visible on those frames only (as « Faire évoluer » left it). */
function balloon() {
  const { doc, f } = level(20, (d, f) =>
    evolve(redRect(d), [{ frame: f[2] }, { frame: f[9], edit: p => ({ ...p, t: { ...p.t, x: 700 } }) }]),
  );
  return { doc: setSpan(doc, top(doc).id, f.slice(2, 10)), f };
}

describe('a ◆ of an end of the evolution dragged outward', () => {
  it('the « Fin » dragged from frame 10 to frame 16: the balloon is seen arriving there', () => {
    const { doc, f } = balloon();
    const next = moveStep(doc, top(doc).id, 1, f[15]);
    expect(stepIndices(next, top(next))).toEqual([2, 15]);
    expect(layerAt(next, top(next), 15).t.x).toBe(700);
    for (const i of [10, 12, 15]) expect(visibleAt(next, top(next), i), `frame ${i + 1}`).toBe(true);
  });

  it('the « Début » dragged from frame 3 to frame 1: the balloon is seen leaving from there', () => {
    const { doc, f } = balloon();
    const next = moveStep(doc, top(doc).id, 0, f[0]);
    expect(stepIndices(next, top(next))).toEqual([0, 9]);
    for (const i of [0, 1]) expect(visibleAt(next, top(next), i), `frame ${i + 1}`).toBe(true);
  });

  it('an end dragged inward leaves the span as it was', () => {
    const { doc, f } = balloon();
    const next = moveStep(doc, top(doc).id, 1, f[6]);
    expect(stepIndices(next, top(next))).toEqual([2, 6]);
    expect(top(next).span).toEqual(top(doc).span);
  });
});
