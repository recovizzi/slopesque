// Pasting into a profile without animation (spec draw-app « Coller dans un profil sans animation »): an evolution
// frozen at its first step, a span let go; an animated layer or a composition comes as the picture of its first
// frame — the model says what to render, in which whole-pixel box, the host renders it, `stillCopy` lays it there.
import { describe, expect, it } from 'vitest';
import { animated, framesLayer, ids } from '../anim/test-support.js';
import { parseDocument } from '../document.js';
import { comp, evolving } from '../levels/test-support.js';
import { FULL_PROFILE, type EditorProfile } from '../profile.js';
import { blank, blob, rect } from '../test-support.js';
import type { DrawDocument, Layer } from '../types.js';
import { setPin } from './layers.js';
import { layerCopy, pasteLayers, stillCopy, stillCopyPlan } from './paste.js';

const STILL: EditorProfile = { ...FULL_PROFILE, animation: null, comp: null };
const valid = (d: DrawDocument) => expect(parseDocument(JSON.parse(JSON.stringify(d)))).toMatchObject({ ok: true });

function source() {
  const d = animated(4);
  const f = ids(d);
  const moving: Layer = { ...evolving(rect(d, 100, 100), f[0], f[3], { x: 600 }), span: { from: f[0], to: f[2] } };
  const group = comp(d, [rect(d, 50, 50)], 2);
  return { doc: { ...d, layers: [...d.layers, moving, group] }, moving, group };
}

describe('a copy pasted without animation', () => {
  it('an evolution frozen at its first step, its span let go; never pinned', () => {
    const { doc, moving } = source();
    const pinned = setPin(doc, moving.id, 'bottom');
    const copy = layerCopy(pinned, [moving.id])!;
    const r = pasteLayers(blank(), copy, [], STILL);
    if (!r.ok) throw new Error('refused');
    const l = r.doc.layers[0];
    expect(l).toMatchObject({ motion: null, span: null, pin: null, t: { x: 100, y: 100 } });
    valid(r.doc);
  });

  it('the plan: each animated layer and composition, in its whole-pixel box, on the first frame of its level', () => {
    const { doc, group } = source();
    const frames = framesLayer(doc);
    const copy = layerCopy(
      doc,
      doc.layers.map(l => l.id),
    )!;
    const plan = stillCopyPlan(copy, blank());
    expect(plan.map(p => p.id)).toEqual([frames.id, group.id]);
    expect(plan[0]).toMatchObject({ box: { x: 0, y: 0, w: 800, h: 800 }, frame: ids(doc)[0] });
    for (const p of plan) {
      expect(Object.values(p.box).every(Number.isInteger)).toBe(true);
      expect(p.view.canvas).toMatchObject({ width: 800, height: 800 });
      expect(p.view.layers).toEqual(copy.layers);
    }
  });

  it('the pictures laid on their boxes, as images of the same name; one without its picture left out', () => {
    const { doc, group, moving } = source();
    const frames = framesLayer(doc);
    const copy = layerCopy(
      doc,
      doc.layers.map(l => l.id),
    )!;
    const meta = { mime: 'image/webp', w: 400, h: 400, bytes: 99 };
    const still = stillCopy(
      copy,
      new Map([[frames.id, { asset: { id: blob('f'), meta }, box: { x: 0, y: 0, w: 800, h: 800 } }]]),
    );
    expect(still.frames).toEqual([]);
    expect(still.stamps).toEqual({});
    expect(still.layers.map(l => l.id)).toEqual([frames.id, moving.id]);
    expect(still.layers.some(l => l.id === group.id)).toBe(false);
    const image = still.layers[0];
    expect(image).toMatchObject({ kind: 'image', asset: blob('f'), name: frames.name, opacity: 1 });
    expect(image.t).toMatchObject({ x: 400, y: 400, scaleX: 2, scaleY: 2 });
    expect(still.assets[blob('f')]).toEqual(meta);
    const r = pasteLayers(blank(), still, [], STILL);
    if (!r.ok) throw new Error('refused');
    expect(r.doc.layers.map(l => l.kind)).toEqual(['image', 'shape']);
    valid(r.doc);
  });
});
