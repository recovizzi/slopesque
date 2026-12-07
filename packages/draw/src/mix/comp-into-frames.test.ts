// « Mixer dans l'animation » of a composition and of an evolving layer (add-draw-motion task 4.4; spec « Animation :
// plages et mixage dans les images », « Composition : mixer et figer »): the cells aimed at flattened with the
// composition's picture (two times); an evolving layer's state of each frame stamped, one stamp per distinct state; a
// « Machine à écrire » stamped as its still state (`stillAt`: the revealed text, anchored where it reads from).
import { describe, expect, it } from 'vitest';
import { intoLayerPlane, mixIntoFrames, stampFrames } from '../anim/cells.js';
import { layerAt, stillAt } from '../anim/motion.js';
import { evolve, level, scoreText } from '../anim/motion-test-support.js';
import { frameRecipe } from '../anim/recipe.js';
import type { TextMeasure } from '../geometry/bounds.js';
import type { RenderedAsset } from '../rendered.js';
import { animated, framesLayer, ids } from '../anim/test-support.js';
import { parseDocument } from '../document.js';
import { layerMatrix, multiplyMatrix } from '../geometry/matrix.js';
import { makeInk } from '../layers.js';
import { comp, evolving, rect } from '../levels/test-support.js';
import { addLayer, setLocked } from '../ops/layers.js';
import { FULL_PROFILE } from '../profile.js';
import { blob, plus } from '../test-support.js';
import type { DrawDocument, TextLayer } from '../types.js';
import { applyCompIntoFrames, planCompIntoFrames } from './comp-into-frames.js';

const pictures = (n: number): RenderedAsset[] =>
  Array.from({ length: n }, (_, i) => ({
    id: blob(String.fromCharCode(97 + i)),
    meta: { mime: 'image/png', w: 800, h: 800, bytes: 100 },
  }));
const valid = (d: DrawDocument) => expect(parseDocument(JSON.parse(JSON.stringify(d)))).toMatchObject({ ok: true });

/** An animation of 8 frames (a stamp on its first), a composition of 2 frames over it. */
function project(): DrawDocument {
  const d = animated(8);
  const stamped = stampFrames(d, framesLayer(d).id, [ids(d)[0]], makeInk(d, { x: 1, y: 1 }), 'over');
  return plus(stamped, { ...comp(d, [rect(d, 300, 300)], 2), id: 'k' });
}

describe('a composition mixed into frames', () => {
  it('plans a picture per distinct cell and composition picture, in the animated layer’s plane', () => {
    const d = project();
    const f = ids(d);
    const target = framesLayer(d);
    const plan = planCompIntoFrames(d, 'k', f.slice(0, 6))!;
    expect(plan).toMatchObject({ kind: 'flatten', comp: 'k', target: target.id, mode: 'over' });
    expect(plan.box).toEqual({ x: -400, y: -400, w: 800, h: 800 });
    expect(plan.groups.map(g => g.frames)).toEqual([[f[0]], [f[1], f[3], f[5]], [f[2], f[4]]]);
    const [cell, placed] = plan.groups[0].recipe.steps;
    expect([cell.kind, placed.kind]).toEqual(['cell', 'comp']);
    const k = d.layers[1];
    const m = multiplyMatrix(layerMatrix(target.t), layerMatrix(placed.layer.t));
    layerMatrix(k.t).forEach((v, i) => expect(m[i]).toBeCloseTo(v, 9));
    expect(cell.layer).toMatchObject({ t: { x: 0, y: 0, rotation: 0, scaleX: 1 }, opacity: 1, mask: [] });
  });

  it('under the animated layer when below it in the list', () => {
    const d = project();
    const r = addLayer({ ...d, layers: [d.layers[0]] }, d.layers[1], FULL_PROFILE, 0);
    if (!r.ok) throw new Error('refused');
    const plan = planCompIntoFrames(r.doc, 'k', ids(d))!;
    expect(plan.mode).toBe('under');
    expect(plan.groups[0].recipe.steps.map(s => s.kind)).toEqual(['comp', 'cell']);
  });

  it('applied: the cells aimed at flattened, shared by a group, the composition out, unused stamps gone', () => {
    const d = project();
    const f = ids(d);
    const plan = planCompIntoFrames(d, 'k', f.slice(0, 6))!;
    const out = applyCompIntoFrames(d, plan, pictures(plan.groups.length));
    const cells = framesLayer(out).cells;
    expect(out.layers.map(l => l.id)).toEqual([framesLayer(d).id]);
    expect(cells[f[1]]).toBe(cells[f[3]]);
    expect(cells[f[0]]).toEqual({ base: { from: 'flat', asset: blob('a') }, stamps: [] });
    expect(cells[f[6]]).toBe(framesLayer(d).cells[f[6]]);
    expect(out.stamps).toEqual({});
    valid(out);
    expect(applyCompIntoFrames(d, plan, [])).toBe(d);
  });

  it('nothing to plan: not a composition, no frame, a locked animated layer', () => {
    const d = project();
    expect(planCompIntoFrames(d, framesLayer(d).id, ids(d))).toBeNull();
    expect(planCompIntoFrames(d, 'k', [])).toBeNull();
    expect(planCompIntoFrames(setLocked(d, framesLayer(d).id, true), 'k', ids(d))).toBeNull();
    expect(mixIntoFrames(d, 'k', ids(d))).toBe(d); // stamping is not for a composition
  });
});

describe('an evolving layer mixed into frames', () => {
  it('stamps its state of each frame, one stamp per distinct state, without evolution', () => {
    let d = animated(10);
    const f = ids(d);
    const l = evolving(rect(d), f[2], f[6], { x: 600, rotation: 45 });
    d = plus(d, l);
    const target = framesLayer(d);
    const out = mixIntoFrames(d, l.id, f);
    expect(out.layers.map(x => x.id)).toEqual([target.id]);
    const cells = framesLayer(out).cells;
    const states = f.map((_, i) => layerAt(d, l, i));
    expect(Object.keys(out.stamps)).toHaveLength(new Set(states).size);
    f.forEach((id, i) => {
      const [s] = cells[id].stamps;
      expect(out.stamps[s]).toEqual({ element: { ...intoLayerPlane(states[i], target), motion: null }, mode: 'over' });
    });
    valid(out);
  });
});

describe('a typing text mixed into frames', () => {
  /** A measure wider than the estimate (each character 30 px): the stamps follow the measure given. */
  const wide: TextMeasure = l => ({ w: l.text.length * 30, h: l.size * 1.2 });

  it('each stamp is the frame’s still state: the recipe’s revealed graphemes, anchored on the left as it reads', () => {
    const { doc: d, f } = level(10, (doc, fr) =>
      evolve(scoreText(doc), [{ frame: fr[0] }, { frame: fr[9], edit: p => ({ ...p, text: 'Score : 0 points' }) }]),
    );
    const l = d.layers[1] as TextLayer;
    const target = framesLayer(d);
    const out = mixIntoFrames(d, l.id, f, undefined, { measure: wide });
    const cells = framesLayer(out).cells;
    f.forEach((id, i) => {
      const still = stillAt(d, l, i, { measure: wide }) as TextLayer;
      const step = frameRecipe(d, id, { measure: wide })!.steps.at(-1)!;
      const shown = step.kind === 'layer' && step.reveal ? step.reveal.graphemes : [...still.text].length;
      const element = out.stamps[cells[id].stamps[0]].element as TextLayer;
      expect(element.text).toBe([...'Score : 0 points'].slice(0, shown).join(''));
      expect(element).toEqual({ ...intoLayerPlane(still, target), motion: null });
    });
    const typing = stillAt(d, l, 4, { measure: wide }) as TextLayer;
    const whole = layerAt(d, l, 4, { measure: wide }) as TextLayer;
    expect(typing.text.length).toBeLessThan(whole.text.length);
    expect(typing.t.x).toBeLessThan(whole.t.x); // the cut text kept on the left, not recentred
    valid(out);
  });
});
