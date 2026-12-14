// The document v2 (add-draw-motion tasks 2.1, 2.2): `motion` on every layer, always written; the steps and their
// poses by kind; the composition, recursive; and what `parseDocument` checks over the tree.
import { describe, expect, it } from 'vitest';
import { FULL_PROFILE } from './profile.js';
import { animated, ids } from './anim/test-support.js';
import { emptyDocument, parseDocument } from './document.js';
import { makeComp, makeInk, makeText } from './layers.js';
import { comp, evolving, nested } from './levels/test-support.js';
import { DocumentSchema, EASES, LayerSchema, MAX_TURNS, SPINS, TEXT_MODES } from './schema.js';
import { blank, blob, rect, withImage } from './test-support.js';
import type { CompLayer, DrawDocument, Layer } from './types.js';

const json = (x: unknown) => JSON.parse(JSON.stringify(x)) as unknown;
const issues = (doc: unknown) => {
  const r = parseDocument(json(doc));
  return r.ok ? [] : r.issues;
};
const accepted = (doc: DrawDocument) => expect(issues(doc)).toEqual([]);

describe('schema v2', () => {
  it('names the options of an evolution', () => {
    expect(EASES).toEqual(['smooth', 'linear', 'in', 'out', 'back', 'hold']);
    expect(SPINS).toEqual(['cw', 'ccw']);
    expect(TEXT_MODES).toEqual(['auto', 'count', 'type', 'fade', 'scramble']);
    expect(MAX_TURNS).toBe(20);
  });

  it('writes `motion: null` and `pin: null` on every new layer and a new document is v3', () => {
    const d = emptyDocument({ format: 'square', background: null, animated: true }, FULL_PROFILE);
    expect(d.v).toBe(3);
    expect(d.layers[0].motion).toBeNull();
    expect(d.layers[0].pin).toBeNull();
    expect(makeInk(d, { x: 1, y: 1 }).motion).toBeNull();
    expect(makeComp(d, { layers: [], timeline: { frames: [{ id: 'f', ms: 100 }] }, playback: 'loop' })).toMatchObject({
      kind: 'comp',
      motion: null,
      t: { x: 400, y: 400, rotation: 0, scaleX: 1, scaleY: 1 },
      name: 'Composition 1',
    });
  });

  it('requires `motion` (null, never absent) and refuses a v2 document without it', () => {
    const d = withImage(blank(), 'a', 10);
    const { motion: _m, ...bare } = d.layers[0];
    expect(LayerSchema.safeParse(bare).success).toBe(false);
    expect(DocumentSchema.safeParse({ ...d, layers: [bare] }).success).toBe(false);
    expect(LayerSchema.safeParse(d.layers[0]).success).toBe(true);
  });

  it('a step holds a whole pose of its kind, its passage options bounded', () => {
    const d = animated(3);
    const [a, , c] = ids(d);
    const l = evolving(rect(d), a, c, { x: 300 });
    expect(LayerSchema.safeParse(l).success).toBe(true);
    const key = l.motion!.keys[1];
    const with1 = (k: object) => ({ ...l, motion: { keys: [l.motion!.keys[0], { ...key, ...k }] } });
    expect(LayerSchema.safeParse(with1({ turns: MAX_TURNS + 1 })).success).toBe(false);
    expect(LayerSchema.safeParse(with1({ turns: 1.5 })).success).toBe(false);
    expect(LayerSchema.safeParse(with1({ ease: 'bounce' })).success).toBe(false);
    expect(LayerSchema.safeParse(with1({ spin: 'left' })).success).toBe(false);
    const { w: _w, ...partial } = key.pose.kind === 'shape' ? key.pose : { w: 0 };
    expect(LayerSchema.safeParse(with1({ pose: partial })).success).toBe(false); // a pose is whole
    expect(LayerSchema.safeParse({ ...l, motion: { keys: [key] } }).success).toBe(false); // two at least
    expect(LayerSchema.safeParse({ ...l, motion: { keys: Array(9).fill(key) } }).success).toBe(false); // eight at most
    const text = makeText(
      d,
      { text: '1', font: 'inter', size: 20, weight: 400, italic: false, align: 'left' },
      { x: 0, y: 0 },
    );
    const t = evolving(text, a, c);
    expect(t.motion!.keys[0].pose).toMatchObject({ kind: 'text', text: '1', mode: 'auto' });
    expect(LayerSchema.safeParse(t).success).toBe(true);
  });

  it('a composition holds layers of any kind, compositions included, and its own timeline', () => {
    const { doc, path } = nested(3);
    accepted(doc);
    const top = doc.layers.at(-1) as CompLayer;
    expect(top.id).toBe(path[0]);
    expect(LayerSchema.safeParse({ ...top, timeline: null }).success).toBe(false); // never null
    expect(LayerSchema.safeParse({ ...top, timeline: { frames: [] } }).success).toBe(false);
    expect(LayerSchema.safeParse({ ...top, playback: 'twice' }).success).toBe(false);
    const deep = json({ ...top, layers: [{ ...top.layers[0], opacity: 3 }, top.layers[1]] });
    const r = parseDocument({ ...doc, layers: [...doc.layers.slice(0, -1), deep] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues.join()).toMatch(/layers\.1\.layers\.0\.opacity/);
  });
});

describe('parseDocument over the tree', () => {
  const base = () => nested(2, 4);
  const replaceTop = (doc: DrawDocument, f: (c: CompLayer) => Layer): DrawDocument => {
    const top = doc.layers.at(-1) as CompLayer;
    return { ...doc, layers: [...doc.layers.slice(0, -1), f(top)] };
  };

  it('frame ids unique in the whole document, layer ids in the whole tree', () => {
    const { doc } = base();
    const project = ids(doc);
    const reused = replaceTop(doc, c => ({ ...c, timeline: { frames: [{ id: project[0], ms: 100 }] } }));
    expect(issues(reused)).toContain('timeline: duplicate frame ids');
    const twin = replaceTop(doc, c => ({ ...c, layers: [...c.layers, { ...doc.layers[0] }] }));
    expect(issues(twin).join()).toMatch(/layers\[1\]\.layers\[2\]: duplicate id/);
  });

  it('spans, cells and steps on the frames of their own level', () => {
    const { doc } = base();
    const project = ids(doc);
    const top = doc.layers.at(-1) as CompLayer;
    const inner = top.timeline.frames.map(f => f.id);
    const spanned = (span: Layer['span']) =>
      replaceTop(doc, c => ({ ...c, layers: [{ ...c.layers[0], span }, c.layers[1]] }));
    accepted(spanned({ from: inner[0], to: inner[2] }));
    expect(issues(spanned({ from: project[0], to: project[1] })).join()).toMatch(/span on unknown frames/);
    const r = rect(doc);
    expect(issues(replaceTop(doc, c => ({ ...c, layers: [evolving(r, project[0], project[2])] }))).join()).toMatch(
      /step 0 on unknown frame/,
    );
    accepted(replaceTop(doc, c => ({ ...c, layers: [evolving(r, inner[0], inner[2])] })));
    // the project's animated layer: cells keyed by the project's frames only
    const frames = doc.layers[0];
    if (frames.kind !== 'frames') throw new Error('frames');
    const stray = {
      ...frames,
      cells: { ...frames.cells, [inner[0]]: { base: { from: 'blank' as const }, stamps: [] } },
    };
    expect(issues({ ...doc, layers: [stray, ...doc.layers.slice(1)] }).join()).toMatch(/cell of unknown frame/);
  });

  it('steps distinct and in order, of the layer’s kind, the layer reflecting the first', () => {
    const doc = animated(4);
    const [a, b, c] = ids(doc);
    const l = evolving(rect(doc), a, c, { x: 500 });
    const at = (x: Layer) => ({ ...doc, layers: [...doc.layers, x] });
    accepted(at(l));
    const keys = l.motion!.keys;
    expect(issues(at({ ...l, motion: { keys: [keys[1], keys[0]] } })).join()).toMatch(/out of order/);
    expect(issues(at({ ...l, motion: { keys: [keys[0], { ...keys[1], frame: a }] } })).join()).toMatch(/out of order/);
    const ink = makeInk(doc, { x: 1, y: 1 });
    const wrong = {
      ...ink,
      motion: { keys: [{ ...keys[0], pose: { kind: 'ink' as const, t: ink.t, opacity: 1 } }, keys[1]] },
    };
    expect(issues(at(wrong)).join()).toMatch(/of another kind \(shape\)/);
    // a layer saved without reflecting its first step is repaired as it is read (decision 40): its Début takes it
    const moved = parseDocument(json(at({ ...l, t: { ...l.t, x: 1 } })));
    expect(moved.ok && moved.doc.layers.at(-1)!.motion!.keys[0].pose.t.x).toBe(1);
    accepted(at({ ...l, opacity: 0.5 }));
    // unless it cannot be: its steps of two kinds
    const mixed = { keys: [keys[0], { ...keys[1], pose: { kind: 'ink' as const, t: l.t, opacity: 1 } }] };
    expect(issues(at({ ...l, t: { ...l.t, x: 1 }, motion: mixed })).join()).toMatch(/does not reflect its first step/);
    accepted(at(evolving(rect(doc), b, c)));
  });

  it('a still level has neither step nor animated layer; a stamp is no composition and has no evolution', () => {
    const still = blank();
    const l = evolving(rect(still), 'f1', 'f2');
    expect(issues({ ...still, layers: [l] }).join()).toMatch(/an evolution in a still level/);
    const anim = animated(2);
    expect(issues({ ...still, layers: [anim.layers[0]] }).join()).toMatch(/an animated layer in a still level/);
    const [a, b] = ids(anim);
    const stamp = (element: Layer) => ({ ...anim, stamps: { s1: { element, mode: 'over' as const } } });
    expect(issues(stamp(comp(anim, []))).join()).toMatch(/stamps\.s1: a composition/);
    expect(issues(stamp(evolving(rect(anim), a, b))).join()).toMatch(/stamps\.s1: an evolution/);
    accepted(stamp(rect(anim)));
  });

  it('a composition in a still project, its assets and stamps the document’s', () => {
    const still = withImage(blank(), 'a', 10);
    const image = still.layers[0];
    accepted({ ...still, layers: [comp(still, [image], 1)] });
    const lost = { ...still, assets: {}, layers: [comp(still, [image], 1)] };
    expect(issues(lost).join()).toMatch(new RegExp(`layers\\[0\\]\\.layers\\[0\\]: unknown asset ${blob('a')}`));
  });
});
