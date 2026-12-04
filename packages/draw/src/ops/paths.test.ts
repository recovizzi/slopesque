import { describe, expect, it } from 'vitest';
import { makeShape, makeText } from '../layers.js';
import { parseDocument } from '../document.js';
import { blank, plus, withRects } from '../test-support.js';
import { setLocked } from './layers.js';
import { deleteNode, insertNode, layerPaths, moveHandle, moveNode, setClosed, setNodeKind, toVector } from './paths.js';

describe('a shape becomes a vector', () => {
  it('keeps its id, name, place, mask and paints; its path takes the layer’s id', () => {
    const d = withRects(2);
    const [a, b] = d.layers;
    const v = toVector(d, a.id);
    const l = v.layers[0];
    expect(l).toMatchObject({ kind: 'vector', id: a.id, name: a.name, t: a.t, mask: a.mask, span: null });
    expect(l.kind === 'vector' && l.items[0]).toMatchObject({ id: a.id, fill: a.kind === 'shape' && a.fill });
    expect(v.layers[1]).toBe(b);
    expect(toVector(v, a.id)).toBe(v);
    expect(parseDocument(v).ok).toBe(true);
    expect(layerPaths(a)[0].id).toBe(a.id);
    expect(
      layerPaths(
        makeText(d, { text: 'x', font: 'inter', size: 9, weight: 400, italic: false, align: 'left' }, { x: 0, y: 0 }),
      ),
    ).toEqual([]);
  });

  it('converts on the first node edit, addressed by the layer’s id', () => {
    const d = withRects(1);
    const id = d.layers[0].id;
    const m = moveNode(d, id, { item: id, sub: 0, node: 0 }, { x: -70, y: -40 });
    const l = m.layers[0];
    expect(l.kind).toBe('vector');
    expect(l.kind === 'vector' && l.items[0].subpaths[0].nodes[0].p).toEqual({ x: -70, y: -40 });
    expect(moveNode(d, id, { item: 'other', sub: 0, node: 0 }, { x: 0, y: 0 })).toBe(d);
    expect(moveNode(d, id, { item: id, sub: 0, node: 0 }, { x: -50, y: -25 })).toBe(d);
  });

  it('edits handles, kinds, inserts, closes, and removes the layer with its last node', () => {
    const d = withRects(1);
    const id = d.layers[0].id;
    const r = { item: id, sub: 0, node: 1 };
    const k = setNodeKind(d, id, r, 'symmetric');
    const n = k.layers[0].kind === 'vector' ? k.layers[0].items[0].subpaths[0].nodes[1] : null;
    expect(n?.kind).toBe('symmetric');
    const h = moveHandle(k, id, r, 'out', { x: 60, y: -15 });
    const hn = h.layers[0].kind === 'vector' ? h.layers[0].items[0].subpaths[0].nodes[1] : null;
    expect(hn?.in).toEqual({ x: -10, y: -10 });
    const i = insertNode(d, id, { item: id, sub: 0, seg: 0 }, 0.5);
    expect(i.layers[0].kind === 'vector' && i.layers[0].items[0].subpaths[0].nodes).toHaveLength(5);
    const open = setClosed(d, id, { item: id, sub: 0 }, false);
    expect(open.layers[0].kind === 'vector' && open.layers[0].items[0].subpaths[0].closed).toBe(false);
    let gone = d;
    for (let j = 0; j < 3; j++) gone = deleteNode(gone, id, { item: id, sub: 0, node: 0 });
    expect(gone.layers).toHaveLength(0);
  });

  it('leaves a locked layer and other kinds alone', () => {
    const d = withRects(1);
    const id = d.layers[0].id;
    const locked = setLocked(d, id, true);
    expect(moveNode(locked, id, { item: id, sub: 0, node: 0 }, { x: 0, y: 0 })).toBe(locked);
    expect(toVector(locked, id)).toBe(locked);
    const t = plus(
      blank(),
      makeText(
        blank(),
        { text: 'x', font: 'inter', size: 9, weight: 400, italic: false, align: 'left' },
        { x: 0, y: 0 },
      ),
    );
    expect(toVector(t, t.layers[0].id)).toBe(t);
    const s = plus(blank(), makeShape(blank(), { shape: 'line', w: 10, h: 0, strokeWidth: 3 }, { x: 0, y: 0 }));
    expect(s.layers[0]).toMatchObject({ fill: null, stroke: { width: 3 } });
  });
});
