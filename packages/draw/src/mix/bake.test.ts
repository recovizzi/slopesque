// Mixing what varies in time (add-draw-motion task 4.3; spec « Composition : mixer et figer », « Mixer, combiner,
// pixelliser »): the bake plan (its box over every frame, its groups of frames showing the same picture, its span),
// then the pictures taken — nothing moves, the count goes down, the cells shared by a group.
import { describe, expect, it } from 'vitest';
import { stampFrames } from '../anim/cells.js';
import { layerAt } from '../anim/motion.js';
import { levelRecipe } from '../anim/recipe.js';
import type { RenderedAsset } from '../anim/still.js';
import { setSpan } from '../anim/still.js';
import { animated, framesLayer, ids, withText } from '../anim/test-support.js';
import { parseDocument } from '../document.js';
import { layerBounds } from '../geometry/bounds.js';
import { makeInk } from '../layers.js';
import { levelView, withinLevel } from '../levels/lens.js';
import { comp, evolving, nested, rect } from '../levels/test-support.js';
import { countLayers } from '../levels/tree.js';
import { setHidden } from '../ops/layers.js';
import { FULL_PROFILE } from '../profile.js';
import { blob, blank, plus } from '../test-support.js';
import type { DrawDocument, Id, Rect } from '../types.js';
import { applyBake, planBake, type BakePlan } from './bake.js';
import { stepsBox } from './box.js';
import { planMix } from './plan.js';

const P = FULL_PROFILE;
const pictures = (plan: { groups: unknown[]; box: Rect }): RenderedAsset[] =>
  plan.groups.map((_, i) => ({
    id: blob(String.fromCharCode(97 + (i % 26))),
    meta: { mime: 'image/webp', w: plan.box.w, h: plan.box.h, bytes: 1000 },
  }));
function bake(d: DrawDocument, ids: readonly Id[]): BakePlan {
  const p = planMix(d, ids, P);
  if (p.kind !== 'bake') throw new Error(p.kind);
  return p;
}
const valid = (d: DrawDocument) => expect(parseDocument(JSON.parse(JSON.stringify(d)))).toMatchObject({ ok: true });
const inside = (r: Rect, box: Rect) =>
  r.x >= box.x && r.y >= box.y && r.x + r.w <= box.x + box.w && r.y + r.h <= box.y + box.h;

describe('planBake', () => {
  it('« Mixer un calque animé et un texte »: two pictures, the text on its frames only', () => {
    let d = withText(animated(24), 300, 300);
    const f = ids(d);
    const [anim, text] = d.layers;
    d = setSpan(d, text.id, f.slice(7, 20));
    const plan = bake(d, [anim.id, text.id]);
    expect(plan.groups.map(g => g.frames)).toEqual([[...f.slice(0, 7), ...f.slice(20)], f.slice(7, 20)]);
    expect(plan.groups.map(g => g.recipe.steps.map(s => s.kind))).toEqual([['cell'], ['cell', 'layer']]);
    expect(plan).toMatchObject({ span: null, sources: [anim.id, text.id], name: text.name });
    expect(plan.box).toEqual({ x: 0, y: 0, w: 800, h: 800 });
  });

  it('« Mixer deux compositions » and a text: a group per distinct pair of inner frames', () => {
    let d = animated(12);
    d = plus(d, comp(d, [rect(d, 100, 100)], 4));
    d = plus(d, comp(d, [rect(d, 400, 300)], 2));
    d = withText(d, 600, 600);
    const [, a, b, t] = d.layers.map(l => l.id);
    const plan = bake(d, [a, b, t]);
    const f = ids(d);
    expect(plan.groups.map(g => g.frames)).toEqual([0, 1, 2, 3].map(k => [f[k], f[k + 4], f[k + 8]]));
    for (const g of plan.groups) expect(g.recipe.steps.map(s => s.kind)).toEqual(['comp', 'comp', 'layer']);
  });

  it('its box holds what every frame shows of the sources, in whole pixels', () => {
    let d = animated(6);
    d = plus(d, comp(d, [rect(d, 50, 60)], 3));
    d = withText(d, 500, 420);
    const src = d.layers.slice(1).map(l => l.id);
    const plan = bake(d, src);
    for (const k of [0, 1, 2, 3, 4, 5]) {
      const steps = levelRecipe(d, k).steps.filter(s => src.includes(s.layer.id));
      expect(inside(stepsBox(steps, d.canvas)!, plan.box)).toBe(true);
    }
    expect(Object.values(plan.box).every(Number.isInteger)).toBe(true);
  });

  it('different spans are allowed: the hull; a frame where none shows has no group', () => {
    let d = animated(12);
    d = plus(d, rect(d));
    d = plus(d, comp(d, [rect(d)], 2));
    const f = ids(d);
    const [, r, c] = d.layers.map(l => l.id);
    d = setSpan(setSpan(d, r, f.slice(2, 6)), c, f.slice(6, 10));
    const plan = bake(d, [r, c]);
    expect(plan.span).toEqual({ from: f[2], to: f[9] });
    expect(plan.groups.flatMap(g => g.frames).sort()).toEqual(f.slice(2, 10).sort());
  });

  it('an evolving layer: frames share a group exactly when its states there are the same object', () => {
    let d = animated(10);
    const f = ids(d);
    const l = evolving(rect(d), f[2], f[6], { x: 600, rotation: 45 });
    d = plus(plus(d, l), rect(d, 300, 300));
    const plan = bake(
      d,
      d.layers.slice(1).map(x => x.id),
    );
    const states = f.map((_, i) => layerAt(d, d.layers[1], i));
    expect(plan.groups).toHaveLength(new Set(states).size);
    for (const g of plan.groups) {
      const at = g.frames.map(id => states[f.indexOf(id)]);
      expect(new Set(at).size).toBe(1);
    }
  });

  it('refused: a locked source, no pictures in the profile, nothing drawn; hidden sources left out', () => {
    let d = animated(3);
    d = plus(d, comp(d, [rect(d)], 2));
    const [a, c] = d.layers.map(l => l.id);
    const locked = { ...d, layers: d.layers.map(l => (l.id === c ? { ...l, locked: true } : l)) };
    expect(planBake(locked, [a, c], P)).toEqual({ kind: 'refused', reason: 'locked' });
    expect(planBake(d, [a, c], { ...P, mix: { ...P.mix, raster: false } })).toEqual({
      kind: 'refused',
      reason: 'disabled',
    });
    expect(planBake(blank(), [], P)).toEqual({ kind: 'refused', reason: 'few' });
    const empty = plus(d, comp(d, [], 2));
    expect(planBake(empty, [empty.layers[2].id], P)).toEqual({ kind: 'refused', reason: 'empty' });
    const plan = planBake(setHidden(d, a, true), [a, c], P);
    expect(plan).toMatchObject({ kind: 'bake', sources: [c] });
  });
});

describe('applyBake', () => {
  it('one animated layer in place of the sources, nothing moves, the count goes down, a cell per group', () => {
    let d = animated(12);
    d = plus(d, comp(d, [rect(d, 100, 100)], 4));
    d = plus(d, comp(d, [rect(d, 400, 300)], 2));
    d = withText(d, 600, 600);
    const src = d.layers.slice(1).map(l => l.id);
    const plan = bake(d, src);
    const r = applyBake(d, plan, pictures(plan));
    const baked = r.doc.layers[1];
    expect(r.doc.layers).toHaveLength(2);
    expect(r.id).toBe(baked.id);
    expect(countLayers(r.doc)).toBe(countLayers(d) - 4);
    if (baked.kind !== 'frames') throw new Error(baked.kind);
    expect(layerBounds(baked)).toEqual(plan.box);
    expect(baked).toMatchObject({ w: plan.box.w, h: plan.box.h, source: null, span: null, motion: null });
    plan.groups.forEach((g, k) => {
      const cells = g.frames.map(id => baked.cells[id]);
      expect(cells.every(c => c === cells[0])).toBe(true);
      expect(cells[0]).toEqual({ base: { from: 'flat', asset: pictures(plan)[k].id }, stamps: [] });
    });
    expect(Object.keys(r.doc.assets)).toHaveLength(plan.groups.length);
    valid(r.doc);
  });

  it('the stamps of a baked animated layer go; pictures that do not fit or sources gone: no change', () => {
    let d = withText(animated(3));
    const anim = framesLayer(d);
    d = stampFrames(d, anim.id, [ids(d)[0]], makeInk(d, { x: 5, y: 5 }), 'over');
    const plan = bake(
      d,
      d.layers.map(l => l.id),
    );
    expect(applyBake(d, plan, pictures(plan)).doc.stamps).toEqual({});
    expect(applyBake(d, plan, pictures(plan).slice(1))).toEqual({ doc: d, id: null });
    const gone = { ...d, layers: d.layers.slice(1) };
    expect(applyBake(gone, plan, pictures(plan))).toEqual({ doc: gone, id: null });
  });

  it('inside a composition, through the lens', () => {
    const { doc, path: deep } = nested(2);
    const path = deep.slice(0, 1); // a rectangle and the inner composition
    const v = levelView(doc, path)!;
    const src = v.layers.map(l => l.id);
    const plan = bake(v, src);
    const r = withinLevel(doc, path, x => applyBake(x, plan, pictures(plan)).doc, P);
    if (!r.ok) throw new Error('refused');
    expect(levelView(r.doc, path)!.layers.map(l => l.kind)).toEqual(['frames']);
    valid(r.doc);
  });
});

describe('a composition in a still level', () => {
  it('is mixed as a picture of its first frame, its content’s box', () => {
    let d: DrawDocument = { ...blank(), canvas: { ...blank().canvas, width: 600, height: 400 } };
    d = plus(d, comp(d, [rect(d, 100, 100)], 3));
    d = plus(d, rect(d, 300, 200));
    const p = planMix(
      d,
      d.layers.map(l => l.id),
      P,
    );
    expect(p.kind).toBe('raster');
    if (p.kind === 'raster') expect(p.box).toEqual({ x: 49, y: 74, w: 302, h: 152 });
  });
});
