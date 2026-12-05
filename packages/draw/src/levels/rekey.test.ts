// New ids for a level (add-draw-motion task 4.2): a composition's copy gets new ids in its whole subtree, its layers'
// frame references following; the references to the parent's frames kept.
import { describe, expect, it } from 'vitest';
import { ids } from '../anim/test-support.js';
import { treeLayers } from './tree.js';
import { remapFrames, rekeyLevel } from './rekey.js';
import { evolving, nested } from './test-support.js';
import type { CompLayer } from '../types.js';

describe('rekeyLevel', () => {
  it('new ids for the composition, its frames and every layer below; spans, steps and cells follow', () => {
    const { doc, path } = nested(3);
    const top = doc.layers.find(l => l.id === path[0]) as CompLayer;
    const f = top.timeline.frames.map(x => x.id);
    const moving = evolving(top.layers[0], f[0], f[3], { x: 9 });
    const src: CompLayer = { ...top, span: { from: ids(doc)[1], to: ids(doc)[4] }, layers: [moving, top.layers[1]] };
    const copy = rekeyLevel(src);
    expect(copy.span).toBe(src.span);
    const before = treeLayers([src]);
    const after = treeLayers([copy]);
    expect(after).toHaveLength(before.length);
    after.forEach((l, i) => expect(l.id).not.toBe(before[i].id));
    const g = copy.timeline.frames.map(x => x.id);
    expect(g.some(id => f.includes(id))).toBe(false);
    expect(copy.layers[0].motion!.keys.map(k => k.frame)).toEqual([g[0], g[3]]);
    const inner = copy.layers[1] as CompLayer;
    expect(inner.timeline.frames.map(x => x.id).some(id => f.includes(id))).toBe(false);
  });

  it('remapFrames: cells of frames left out go; the same layer when nothing changes', () => {
    const { doc } = nested(1);
    const anim = doc.layers[0];
    if (anim.kind !== 'frames') throw new Error(anim.kind);
    const [a] = ids(doc);
    const moved = remapFrames(anim, new Map([[a, 'x']]));
    expect(moved.kind === 'frames' && Object.keys(moved.cells)).toEqual(['x']);
    expect(remapFrames(anim, new Map(ids(doc).map(id => [id, id])))).toBe(anim);
  });
});
