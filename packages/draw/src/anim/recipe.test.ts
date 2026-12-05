// The frame recipe v2 (add-draw-motion task 2.6): recursive — a composition is its recipe at the frame it shows —,
// each layer at its state (`layerAt`, the skeleton: itself), memoised; a still project takes the same path.
import { describe, expect, it } from 'vitest';
import { compAt, compView } from '../levels/lens.js';
import { comp, evolving, nested, rect } from '../levels/test-support.js';
import { blank } from '../test-support.js';
import type { CompLayer, DrawDocument } from '../types.js';
import { layerAt } from './motion.js';
import { frameRecipe, levelRecipe, stillRecipe, type FrameRecipe, type RecipeStep } from './recipe.js';
import { animated, ids } from './test-support.js';

const compStep = (r: FrameRecipe) => {
  const s = r.steps.find((x): x is Extract<RecipeStep, { kind: 'comp' }> => x.kind === 'comp');
  if (!s) throw new Error('no composition');
  return s;
};

describe('the recipe of a frame', () => {
  it('nests a composition’s recipe at the frame it shows, three levels down', () => {
    const { doc, path } = nested(3, 12);
    const r = frameRecipe(doc, ids(doc)[5])!;
    expect(r.frame).toBe(doc.timeline!.frames[5]);
    expect(r.steps.map(s => s.kind)).toEqual(['cell', 'comp']);
    let step = compStep(r);
    for (let depth = 1; depth <= 3; depth++) {
      const c = compAt(doc, path.slice(0, depth))!;
      expect(step.layer).toBe(c);
      expect(step.inner.frame).toBe(c.timeline.frames[1]); // 500 ms in a loop of 400
      expect(step.inner.steps[0]).toEqual({ kind: 'layer', layer: c.layers[0], reveal: null });
      if (depth < 3) step = compStep(step.inner);
    }
    expect(step.inner.steps).toHaveLength(1);
  });

  it('is memoised: the same document and frame, the same recipe; the same inner frame, the same inner recipe', () => {
    const { doc } = nested(1, 12);
    const f = ids(doc);
    expect(frameRecipe(doc, f[3])).toBe(frameRecipe(doc, f[3]));
    expect(compStep(frameRecipe(doc, f[1])!).inner).toBe(compStep(frameRecipe(doc, f[5])!).inner);
    expect(compStep(frameRecipe(doc, f[1])!).inner).not.toBe(compStep(frameRecipe(doc, f[2])!).inner);
    expect(frameRecipe(doc, 'nope')).toBeNull();
    expect(frameRecipe(blank(), 'nope')).toBeNull();
  });

  it('a composition’s hidden layers and spans are its own; a hidden composition shows nothing', () => {
    const d = animated(4);
    const inner = comp(d, [rect(d), { ...rect(d), hidden: true }], 4);
    const f = inner.timeline.frames.map(x => x.id);
    const spanned = { ...inner, layers: [{ ...inner.layers[0], span: { from: f[2], to: f[3] } }, inner.layers[1]] };
    const doc = { ...d, layers: [...d.layers, spanned] };
    expect(compStep(frameRecipe(doc, ids(doc)[0])!).inner.steps).toEqual([]);
    expect(compStep(frameRecipe(doc, ids(doc)[2])!).inner.steps).toHaveLength(1);
    const hidden = { ...d, layers: [...d.layers, { ...spanned, hidden: true }] };
    expect(frameRecipe(hidden, ids(hidden)[2])!.steps.map(s => s.kind)).toEqual(['cell']);
  });

  it('a still project: its layers, its compositions at their first frame', () => {
    const d = blank();
    const c: CompLayer = comp(d, [rect(d)], 3);
    const doc: DrawDocument = { ...d, layers: [rect(d), c, { ...rect(d), hidden: true }] };
    const r = stillRecipe(doc);
    expect(r).toMatchObject({ frame: null, index: 0 });
    expect(r.steps.map(s => s.kind)).toEqual(['layer', 'comp']);
    expect(compStep(r).inner.frame).toBe(c.timeline.frames[0]);
    expect(stillRecipe(doc)).toBe(r);
    expect(levelRecipe(compView(doc, c), 99).index).toBe(2); // brought into its timeline
  });
});

describe('layerAt (the skeleton)', () => {
  it('a layer that does not evolve is itself; an evolving one its reflection, the same object on a frame', () => {
    const d = animated(4);
    const f = ids(d);
    const still = rect(d);
    expect(layerAt(d, still, 2)).toBe(still);
    const moving = evolving(rect(d), f[0], f[3], { x: 500 });
    expect(layerAt(d, moving, 1)).toBe(layerAt(d, moving, 1));
    expect(layerAt(d, moving, 0).t).toEqual(moving.t);
    expect(layerAt(d, moving, null)).toBe(moving);
    expect(layerAt(blank(), moving, 2)).toBe(moving); // a still level: nothing evolves
  });
});
