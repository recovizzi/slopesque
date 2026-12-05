// The level lens (add-draw-motion task 2.4): a composition three levels down seen as a document; existing operations
// of each family applied to it as they are, written back with structural sharing; the limits of the tree.
import { describe, expect, it } from 'vitest';
import { addFrame, deleteFrames, reverseFrames } from '../anim/frames.js';
import { stampFrames } from '../anim/cells.js';
import { setDelays } from '../anim/delays.js';
import { setSpan } from '../anim/still.js';
import { ids } from '../anim/test-support.js';
import { makeFrames, makeInk } from '../layers.js';
import { applyVectorMix } from '../mix/apply.js';
import { planMix } from '../mix/plan.js';
import { addInkStroke } from '../ops/ink.js';
import { addMaskStroke } from '../ops/mask.js';
import { addLayer, removeLayers, renameLayer, translateLayers } from '../ops/layers.js';
import type { OpResult } from '../ops/common.js';
import { recolour, setColour } from '../ops/paint.js';
import { FULL_PROFILE } from '../profile.js';
import type { CompLayer, DrawDocument, Layer } from '../types.js';
import { compAt, deepestLevel, levelOfLayer, levelView, withinLevel, writeLevel } from './lens.js';
import { comp, nested, rect } from './test-support.js';
import { countLayers } from './tree.js';

const P = FULL_PROFILE;
const ok = (r: { ok: true; doc: DrawDocument } | { ok: false }) => {
  if (!r.ok) throw new Error('refused');
  return r.doc;
};
const view = (doc: DrawDocument, path: readonly string[]) => {
  const v = levelView(doc, path);
  if (!v) throw new Error('no level');
  return v;
};

describe('levelView', () => {
  it('the project is the document; a composition is its layers and timeline with the document’s parts', () => {
    const { doc, path } = nested(3);
    expect(levelView(doc, [])).toBe(doc);
    const v = view(doc, path);
    const deepest = compAt(doc, path)!;
    expect(v.layers).toBe(deepest.layers);
    expect(v.timeline).toBe(deepest.timeline);
    for (const k of ['v', 'canvas', 'stamps', 'assets', 'palette', 'view'] as const) expect(v[k]).toBe(doc[k]);
    expect(levelView(doc, path)).toBe(v); // memoised
    expect(levelView(doc, [...path.slice(0, 2), 'gone'])).toBeNull();
    expect(levelView(doc, [doc.layers[0].id])).toBeNull(); // not a composition
  });

  it('where a layer lives; the deepest level of a path that still exists', () => {
    const { doc, path } = nested(3);
    const deep = compAt(doc, path)!.layers[0];
    expect(levelOfLayer(doc, deep.id)).toEqual(path);
    expect(levelOfLayer(doc, doc.layers[0].id)).toEqual([]);
    expect(levelOfLayer(doc, 'nobody')).toBeNull();
    expect(deepestLevel(doc, path)).toBe(path);
    expect(deepestLevel(doc, [path[0], 'gone', path[2]])).toEqual([path[0]]);
    expect(deepestLevel(doc, ['gone'])).toEqual([]);
  });
});

describe('writeLevel and withinLevel', () => {
  it('writes a change three levels down with structural sharing; nothing changed: the same document', () => {
    const { doc, path } = nested(3);
    const v = view(doc, path);
    const moved = translateLayers(v, [v.layers[0].id], 5, 0);
    const next = writeLevel(doc, path, moved);
    expect(compAt(next, path)!.layers[0].t.x).toBe(v.layers[0].t.x + 5);
    expect(next.layers[0]).toBe(doc.layers[0]); // the project's animated layer untouched
    const [c1, c2] = [compAt(doc, path.slice(0, 1))!, compAt(doc, path.slice(0, 2))!];
    expect(compAt(next, path.slice(0, 1))!.layers[0]).toBe(c1.layers[0]); // siblings on the way: the same
    expect(compAt(next, path.slice(0, 2))!.layers[0]).toBe(c2.layers[0]);
    expect(compAt(next, path)!.timeline).toBe(compAt(doc, path)!.timeline);
    expect(writeLevel(doc, path, v)).toBe(doc);
    expect(writeLevel(doc, ['gone'], moved)).toBe(doc);
    expect(withinLevel(doc, path, x => x, P)).toEqual({ ok: true, doc });
  });

  it('an operation of each family applies as it is inside a composition at depth 3', () => {
    const { doc, path } = nested(3);
    const within = (x: DrawDocument, op: (v: DrawDocument) => DrawDocument | OpResult) =>
      ok(withinLevel(x, path, op, P));
    const inner = () => compAt(d, path)!;
    let d = doc;
    // layers
    d = within(d, v => addLayer(v, rect(v, 300, 300), P));
    expect(inner().layers).toHaveLength(2);
    d = within(d, v => renameLayer(v, v.layers[1].id, 'Bouche'));
    expect(inner().layers[1].name).toBe('Bouche');
    // paint, ink, mask
    d = within(d, v => recolour(v, [v.layers[1].id], 'primary', '#ff0000ff'));
    expect(inner().layers[1]).toMatchObject({ kind: 'shape', fill: '#ff0000ff' });
    d = within(d, v =>
      addInkStroke(
        v,
        { pts: [10, 10, 50, 60, 90, 10], size: 6, colour: '#000000ff', smoothing: 0.5, thinning: 0.5 },
        { layer: null, fresh: true },
        P,
      ),
    );
    const ink = inner().layers.at(-1)!;
    expect(ink.kind).toBe('ink');
    d = within(d, v => addMaskStroke(v, ink.id, { op: 'erase', pts: [20, 20, 40, 40], size: 8, hardness: 1 }));
    expect(inner().layers.at(-1)!.mask).toHaveLength(1);
    // the palette is the document's: written back from the view
    d = within(d, v => setColour(v, 'primary', '#00ff00ff'));
    expect(d.palette.primary).toBe('#00ff00ff');
    // mix
    const two = inner()
      .layers.slice(0, 2)
      .map(l => l.id);
    d = within(d, v => {
      const plan = planMix(v, two, P);
      if (plan.kind !== 'vector') throw new Error(plan.kind);
      return applyVectorMix(v, two, plan.layer).doc;
    });
    expect(inner().layers.map(l => l.kind)).toEqual(['vector', 'ink']);
    // the strip: its own timeline, frames added, delays, reversed, deleted; spans follow
    const frames0 = ids(view(d, path));
    d = within(d, v => addFrame(v, frames0[0], P));
    expect(inner().timeline.frames).toHaveLength(5);
    expect(d.timeline!.frames).toHaveLength(12); // the project's untouched
    d = within(d, v => setDelays(v, [ids(v)[1]], 250, P));
    d = within(d, v => setSpan(v, v.layers[0].id, ids(v).slice(1, 3)));
    d = within(d, v => reverseFrames(v, ids(v)));
    d = within(d, v => deleteFrames(v, [ids(v)[0]]));
    expect(inner().timeline.frames).toHaveLength(4);
    expect(inner().layers[0].span).not.toBeNull();
    // removed
    d = within(d, v => removeLayers(v, [v.layers[1].id]));
    expect(inner().layers).toHaveLength(1);
  });

  it('stamps live at the document: a composition’s cells keep theirs when another level prunes', () => {
    const { doc, path } = nested(2, 4);
    const v = view(doc, path);
    const frames = makeFrames(v, { w: 100, h: 100, source: null, cells: {} }, { x: 50, y: 50 });
    let d = ok(withinLevel(doc, path, x => addLayer(x, frames, P), P));
    d = ok(
      withinLevel(d, path, x => stampFrames(x, frames.id, ids(x).slice(0, 2), makeInk(x, { x: 1, y: 1 }), 'over'), P),
    );
    expect(Object.keys(d.stamps)).toHaveLength(1);
    const stamp = Object.keys(d.stamps)[0];
    // a project's change of frames prunes the stamps over the tree: this one is kept
    const pruned = deleteFrames(d, [ids(d)[0]]);
    expect(Object.keys(pruned.stamps)).toEqual([stamp]);
    // a level that drops its last cell using it: the stamp goes
    const gone = ok(withinLevel(d, path, x => deleteFrames(x, ids(x).slice(0, 2)), P));
    expect(gone.stamps).toEqual({});
  });

  it('a composition keeps its timeline: only the project becomes still', () => {
    const { doc, path } = nested(1, 4);
    const v = view(doc, path);
    const next = writeLevel(doc, path, { ...v, timeline: null, layers: [] });
    expect(compAt(next, path)!.timeline).toBe(compAt(doc, path)!.timeline);
    expect(compAt(next, path)!.layers).toEqual([]);
  });

  it('refuses past 10 layers in a level and 40 in the project; a refusal of the operation is given back', () => {
    const { doc, path } = nested(1, 2);
    let d = doc;
    for (let i = 0; i < 9; i++) d = ok(withinLevel(d, path, v => addLayer(v, rect(v), P), P));
    expect(compAt(d, path)!.layers).toHaveLength(10);
    const eleventh = withinLevel(d, path, v => addLayer(v, rect(v), P), P);
    expect(eleventh).toEqual({ ok: false, refusal: { kind: 'layers', limit: 10, count: 10 } });
    // an operation that does not check: refused by the lens all the same
    const sneaky = withinLevel(d, path, v => ({ ...v, layers: [...v.layers, rect(v)] }), P);
    expect(sneaky).toEqual({ ok: false, refusal: { kind: 'layers', limit: 10, count: 10 } });
    // 40 in the project: three more compositions of 9 layers
    const full = (n: number): Layer[] => Array.from({ length: n }, () => rect(d));
    const comps: CompLayer[] = [comp(d, full(9)), comp(d, full(9)), comp(d, full(8))];
    d = { ...d, layers: [...d.layers, ...comps] };
    expect(countLayers(d)).toBe(2 + 10 + 3 + 26);
    expect(withinLevel(d, [], v => removeLayers(v, [comps[2].id]), P).ok).toBe(true);
    const less = ok(withinLevel(d, [comps[2].id], v => removeLayers(v, [v.layers[0].id]), P));
    expect(countLayers(less)).toBe(40);
    const r = withinLevel(less, [comps[0].id], v => addLayer(v, rect(v), P), P);
    expect(r).toEqual({ ok: false, refusal: { kind: 'allLayers', limit: 40, count: 40 } });
  });
});
