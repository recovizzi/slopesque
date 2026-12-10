// « Figer en images » of an evolving composition must move nothing on any frame: a point of its plane lands on the
// same canvas point on a frame between the steps, not only on the steps. A moved local origin (`shiftOrigin`) is exact
// only while the evolution keeps its plane's rotation and scale: an evolution that turns or scales gets a box centred
// on the composition's origin, so its origin does not move.
import { describe, expect, it } from 'vitest';
import { layerAt } from '../anim/motion.js';
import { animated, ids } from '../anim/test-support.js';
import { toCanvas } from '../geometry/matrix.js';
import { comp, evolving } from '../levels/test-support.js';
import { FULL_PROFILE } from '../profile.js';
import { blob, plus, rect } from '../test-support.js';
import type { CompLayer, Pt } from '../types.js';
import { applyFreeze, planFreeze } from './freeze.js';

/** An 11-frame project with a composition whose rectangle sits in a corner of its plane, evolving from frame 1 to
 *  frame 11 by `end`. */
function cornered(end: Partial<CompLayer['t']>) {
  const d = animated(11);
  const f = ids(d);
  const c = evolving({ ...comp(d, [rect(d, 150, 120)], 2), id: 'k' }, f[0], f[10], end);
  return { doc: plus(d, c), c };
}

function frozen(end: Partial<CompLayer['t']>) {
  const { doc, c } = cornered(end);
  const plan = planFreeze(doc, 'k', FULL_PROFILE);
  if (plan.kind !== 'freeze') throw new Error(plan.reason);
  const pictures = plan.groups.map((_, i) => ({
    id: blob(String.fromCharCode(97 + i)),
    meta: { mime: 'image/webp', w: plan.box.w, h: plan.box.h, bytes: 500 },
  }));
  const out = applyFreeze(doc, plan, pictures);
  return { doc, c, plan, out, layer: out.layers.find(l => l.id === 'k')! };
}

describe('« Figer en images » of an evolving composition', () => {
  it('turning and moving: every frame, between the steps too, shows each point where it was', () => {
    const { doc, c, plan, out, layer } = frozen({ rotation: 90, x: 300 });
    const centre = { x: doc.canvas.width / 2, y: doc.canvas.height / 2 };
    const middle = { x: plan.box.x + plan.box.w / 2, y: plan.box.y + plan.box.h / 2 };
    const from = (p: Pt, o: Pt) => ({ x: p.x - o.x, y: p.y - o.y });
    for (const q of [
      { x: 100, y: 95 },
      { x: 200, y: 145 },
    ])
      for (const i of [0, 3, 5, 10]) {
        const a = toCanvas(layerAt(doc, c, i).t, from(q, centre));
        const b = toCanvas(layerAt(out, layer, i).t, from(q, middle));
        expect(b.x, `frame ${i} x`).toBeCloseTo(a.x, 3);
        expect(b.y, `frame ${i} y`).toBeCloseTo(a.y, 3);
      }
  });

  it('only moving: the box stays tight around what it draws', () => {
    const { plan } = frozen({ x: 300 });
    expect(plan.box.x + plan.box.w).toBeLessThan(400);
  });
});
