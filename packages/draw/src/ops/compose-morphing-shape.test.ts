// « Animer ce calque » on a shape that turns into another sort of shape (a vector between its steps), cut by its span:
// the new steps at the bounds are computed there as vectors, and the layer must still be a valid evolution (its steps
// of its own kind, reflecting its « Début »).
import { describe, expect, it } from 'vitest';
import { evolve, level, redRect } from '../anim/motion-test-support.js';
import { layerAt } from '../anim/motion.js';
import { reflectsStart } from '../anim/pose.js';
import { setSpan } from '../anim/still.js';
import { parseDocument } from '../document.js';
import { FULL_PROFILE } from '../profile.js';
import { compose } from './comp.js';

describe('compose a morphing shape cut by its span', () => {
  it('gives a valid document whose inner layer reflects its first step', () => {
    const { doc: d0, f } = level(12, d =>
      evolve(redRect(d), [
        { frame: d.timeline!.frames[1].id },
        { frame: d.timeline!.frames[10].id, edit: p => ({ ...p, shape: 'star' }) as typeof p },
      ]),
    );
    const id = d0.layers[1].id;
    const d = setSpan(d0, id, f.slice(4, 9));
    const r = compose(d, [id], [], FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    const comp = r.doc.layers.find(l => l.kind === 'comp');
    if (comp?.kind !== 'comp') throw new Error('no composition');
    expect(reflectsStart(comp.layers[0])).toBe(true);
    expect(parseDocument(JSON.parse(JSON.stringify(r.doc)))).toMatchObject({ ok: true });
  });

  it('keeps a shape at every step, the bound steps holding the nearer sort where the frame shows it', () => {
    const { doc: d0, f } = level(12, d =>
      evolve(redRect(d), [
        { frame: d.timeline!.frames[1].id },
        { frame: d.timeline!.frames[10].id, edit: p => ({ ...p, shape: 'star', t: { ...p.t, x: 1000 } }) as typeof p },
      ]),
    );
    const id = d0.layers[1].id;
    const d = setSpan(d0, id, f.slice(4, 9));
    const r = compose(d, [id], [], FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    const comp = r.doc.layers.find(l => l.kind === 'comp');
    if (comp?.kind !== 'comp') throw new Error('no composition');
    const inner = comp.layers[0];
    expect(inner.kind).toBe('shape');
    const poses = inner.motion!.keys.map(k => k.pose);
    expect(poses.map(p => (p.kind === 'shape' ? p.shape : p.kind))).toEqual(['rect', 'star']);
    const xAt = (i: number) => layerAt(d, d.layers[1], i).t.x;
    expect(poses.map(p => p.t.x)).toEqual([xAt(4), xAt(8)]);
  });
});
