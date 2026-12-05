// « Figer en images » (add-draw-motion task 4.4; spec « Composition : mixer et figer », « Figer pour peindre »): one
// picture per distinct inner frame, keyed by the parent's frames; the composition's transform, opacity, mask,
// effects, span and evolution kept, its origin moved to the box's centre; a still level: an image.
import { describe, expect, it } from 'vitest';
import { stampFrames } from '../anim/cells.js';
import type { RenderedAsset } from '../anim/still.js';
import { animated, framesLayer, ids } from '../anim/test-support.js';
import { parseDocument } from '../document.js';
import { layerBounds } from '../geometry/bounds.js';
import { applyMatrix, layerMatrix, multiplyMatrix } from '../geometry/matrix.js';
import { makeInk } from '../layers.js';
import { comp, evolving, rect } from '../levels/test-support.js';
import { compMatrix } from '../levels/tree.js';
import { setPlayback } from '../ops/comp.js';
import { FULL_PROFILE } from '../profile.js';
import { blank, blob, plus } from '../test-support.js';
import type { CompLayer, DrawDocument, Pt, Rect } from '../types.js';
import { applyFreeze, planFreeze, shiftOrigin, type FreezePlan } from './freeze.js';

const P = FULL_PROFILE;
const pictures = (plan: { groups: unknown[]; box: Rect }, scale = 1): RenderedAsset[] =>
  plan.groups.map((_, i) => ({
    id: blob(String.fromCharCode(97 + i)),
    meta: { mime: 'image/webp', w: plan.box.w * scale, h: plan.box.h * scale, bytes: 500 },
  }));
function freeze(d: DrawDocument, id: string): FreezePlan {
  const p = planFreeze(d, id, P);
  if (p.kind !== 'freeze') throw new Error(p.reason);
  return p;
}
const near = (a: Pt, b: Pt) => {
  expect(a.x).toBeCloseTo(b.x, 6);
  expect(a.y).toBeCloseTo(b.y, 6);
};
const valid = (d: DrawDocument) => expect(parseDocument(JSON.parse(JSON.stringify(d)))).toMatchObject({ ok: true });

/** An animated project of 12 frames with a composition of 4 frames holding an animated layer, a stamp on each
 *  frame (each inner frame a different picture). */
function project(): { d: DrawDocument; c: CompLayer } {
  const d = animated(12);
  const inner = animated(4);
  const anim = framesLayer(inner);
  const stamped = ids(inner).reduce((x, f) => stampFrames(x, anim.id, [f], makeInk(x, { x: 3, y: 3 }), 'over'), inner);
  const c: CompLayer = { ...comp(d, [rect(d, 200, 150)], 4), id: 'k' };
  const cells = Object.fromEntries(c.timeline.frames.map((f, i) => [f.id, framesLayer(stamped).cells[ids(inner)[i]]]));
  const withAnim: CompLayer = { ...c, layers: [...c.layers, { ...framesLayer(stamped), cells }] };
  return { d: { ...plus(d, withAnim), stamps: stamped.stamps }, c: withAnim };
}

describe('planFreeze', () => {
  it('one group per inner picture shown, keyed by the parent’s frames (« En boucle », « Une fois »)', () => {
    const { d } = project();
    const f = ids(d);
    expect(freeze(d, 'k').groups.map(g => g.frames)).toEqual([0, 1, 2, 3].map(k => [f[k], f[k + 4], f[k + 8]]));
    const once = freeze(setPlayback(d, 'k', 'once'), 'k');
    expect(once.groups.map(g => g.frames)).toEqual([[f[0]], [f[1]], [f[2]], f.slice(3)]);
    expect(once.groups.map(g => g.recipe.index)).toEqual([0, 1, 2, 3]);
    expect(freeze(d, 'k').box).toEqual({ x: 0, y: 0, w: 800, h: 800 }); // the inner animated layer: the canvas
    const alike = { ...d, layers: [d.layers[0], { ...comp(d, [rect(d)], 4), id: 'same' }] };
    expect(freeze(alike, 'same').groups).toHaveLength(1); // inner frames drawing the same: one picture
  });

  it('refused: not a composition, locked, nothing drawn', () => {
    const { d } = project();
    expect(planFreeze(d, d.layers[0].id, P)).toEqual({ kind: 'refused', reason: 'few' });
    const locked = { ...d, layers: d.layers.map(l => (l.id === 'k' ? { ...l, locked: true } : l)) };
    expect(planFreeze(locked, 'k', P)).toEqual({ kind: 'refused', reason: 'locked' });
    const empty = plus(d, { ...comp(d, [], 2), id: 'e' });
    expect(planFreeze(empty, 'e', P)).toEqual({ kind: 'refused', reason: 'empty' });
  });
});

describe('applyFreeze', () => {
  it('keeps the transform, opacity, mask, effects, span and evolution, nothing moving; its stamps pruned', () => {
    const { d: d0 } = project();
    const f = ids(d0);
    const turned = (l: CompLayer): CompLayer => ({
      ...l,
      t: { ...l.t, x: 300, y: 260, rotation: 30, scaleX: 0.5, scaleY: 0.75 },
      opacity: 0.6,
      mask: [{ op: 'erase', pts: [10, 20, 30, 40], size: 8, hardness: 1 }],
      effects: [{ kind: 'shadow', dx: 2, dy: 3, blur: 4, colour: '#000000ff' }],
      span: { from: f[1], to: f[10] },
    });
    const c = evolving(turned(project().c), f[2], f[8], { x: 500 });
    const d = { ...d0, layers: d0.layers.map(l => (l.id === 'k' ? c : l)) };
    const plan = { ...freeze(d, 'k'), box: { x: 150, y: 100, w: 300, h: 200 } };
    const out = applyFreeze(d, plan, pictures(plan));
    const frozen = out.layers[1];
    if (frozen.kind !== 'frames') throw new Error(frozen.kind);
    expect(frozen).toMatchObject({ id: 'k', name: c.name, opacity: 0.6, effects: c.effects, span: c.span, w: 300 });
    const centre = { x: 300, y: 200 };
    const local = (q: Pt) => ({ x: q.x - centre.x, y: q.y - centre.y });
    for (const q of [centre, { x: 150, y: 100 }, { x: 450, y: 300 }]) {
      near(applyMatrix(layerMatrix(frozen.t), local(q)), applyMatrix(compMatrix(c, d.canvas), q));
      c.motion!.keys.forEach((k, i) => {
        const t = frozen.motion!.keys[i].pose.t;
        near(
          applyMatrix(layerMatrix(t), local(q)),
          applyMatrix(multiplyMatrix(layerMatrix(k.pose.t), [1, 0, 0, 1, -400, -400]), q),
        );
      });
    }
    expect(frozen.motion!.keys.map(k => k.pose.kind)).toEqual(['frames', 'frames']);
    const m = frozen.mask[0].pts;
    near(applyMatrix(layerMatrix(frozen.t), { x: m[0], y: m[1] }), applyMatrix(layerMatrix(c.t), { x: 10, y: 20 }));
    expect(out.stamps).toEqual({});
    valid(out);
  });

  it('« Figer pour peindre »: a stroke on its 3rd frame stays on that frame', () => {
    const { d } = project();
    const plan = freeze(d, 'k');
    const out = applyFreeze(d, plan, pictures(plan));
    const f = ids(out);
    const painted = stampFrames(out, 'k', [f[2]], makeInk(out, { x: 9, y: 9 }), 'over');
    const before = framesLayer({ ...out, layers: [out.layers[1]] }).cells;
    const after = framesLayer({ ...painted, layers: [painted.layers[1]] }).cells;
    expect(f.filter(id => after[id] !== before[id])).toEqual([f[2]]);
    expect(after[f[6]]).toBe(before[f[6]]); // the same inner frame, untouched
  });

  it('in a still level: an image of its first frame, scaled to the box', () => {
    let d: DrawDocument = { ...blank(), canvas: { ...blank().canvas, width: 600, height: 400 } };
    d = plus(d, { ...comp(d, [rect(d, 100, 100)], 3), id: 'k' });
    const plan = freeze(d, 'k');
    expect(plan).toMatchObject({ still: true, box: { x: 49, y: 74, w: 102, h: 52 } });
    const out = applyFreeze(d, plan, pictures(plan, 2));
    expect(out.layers[0]).toMatchObject({ id: 'k', kind: 'image', w: 204, h: 104 });
    expect(layerBounds(out.layers[0])).toEqual(plan.box);
    valid(out);
  });

  it('pictures that do not fit, a composition gone: no change; an origin moved by nothing: the same layer', () => {
    const { d } = project();
    const plan = freeze(d, 'k');
    expect(applyFreeze(d, plan, [])).toBe(d);
    const gone = { ...d, layers: d.layers.slice(0, 1) };
    expect(applyFreeze(gone, plan, pictures(plan))).toBe(gone);
    expect(shiftOrigin(d.layers[1], { x: 0, y: 0 })).toBe(d.layers[1]);
  });
});
