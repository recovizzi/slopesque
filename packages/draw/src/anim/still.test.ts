import { describe, expect, it } from 'vitest';
import { parseDocument } from '../document.js';
import { makeInk } from '../layers.js';
import { FULL_PROFILE } from '../profile.js';
import { blob, withRects } from '../test-support.js';
import type { Asset, DrawDocument } from '../types.js';
import { stampFrames } from './cells.js';
import { deleteFrames } from './frames.js';
import { addAnimatedLayer, retime, type AnimatedSource } from './import.js';
import { setSpan, stillNeeds, toStill } from './still.js';
import { animated, framesLayer, ids, withText } from './test-support.js';

const png: Asset = { mime: 'image/png', w: 800, h: 800, bytes: 500 };
const gif: Asset = { mime: 'image/gif', w: 200, h: 100, bytes: 9000 };
const source = (ms: number[], count = ms.length): AnimatedSource => ({
  asset: { id: blob('c'), meta: gif },
  count,
  w: 200,
  h: 100,
  kept: ms.map((m, index) => ({ index, ms: m })),
});
const ok = <T extends object>(r: ({ ok: true; doc: DrawDocument } & T) | { ok: false }) => {
  if (!r.ok) throw new Error('refused');
  return r;
};

describe('back to a still project', () => {
  it('waits for an animation of one frame, then turns each animated layer into an image of its cell', () => {
    let d = withText(animated(3));
    const [a, b, c] = ids(d);
    const f = framesLayer(d);
    expect(stillNeeds(d)).toBeNull();
    expect(stillNeeds(withRects(1))).toBeNull();
    d = stampFrames(d, f.id, [b], makeInk(d, { x: 0, y: 0 }), 'over');
    d = setSpan(d, d.layers[1].id, [c]);
    d = deleteFrames(d, [a, c]);
    expect(d.layers[1].span).toEqual({ empty: true });
    expect(stillNeeds(d)).toEqual([f.id]);
    expect(toStill(d)).toBe(d);
    const s = toStill(d, { [f.id]: { id: blob('d'), meta: png } });
    expect(s.timeline).toBeNull();
    expect(s.stamps).toEqual({});
    expect(s.assets[blob('d')]).toEqual(png);
    expect(s.layers[0]).toMatchObject({ kind: 'image', id: f.id, name: 'Animation', asset: blob('d'), w: 800, h: 800 });
    expect(s.layers[0].t).toEqual(f.t);
    expect(s.layers[1]).toMatchObject({ kind: 'text', span: null, hidden: true });
    expect(parseDocument(JSON.parse(JSON.stringify(s))).ok).toBe(true);
  });

  it('drops an empty animated layer, makes a flattened cell its image, without any render', () => {
    const one = withText(animated(1));
    expect(stillNeeds(one)).toEqual([]);
    const s = toStill(one);
    expect(s.layers.map(l => l.kind)).toEqual(['text']);
    expect(s.layers[0]).toBe(one.layers[1]);
    const f = framesLayer(one);
    const [a] = ids(one);
    const flat = {
      ...one,
      assets: { [blob('f')]: png },
      layers: [{ ...f, cells: { [a]: { base: { from: 'flat' as const, asset: blob('f') }, stamps: [] } } }],
    };
    expect(toStill(flat).layers[0]).toMatchObject({ kind: 'image', asset: blob('f') });
  });
});

describe('importing an animation', () => {
  it('makes a still project animated: the timeline takes its frames and delays, the cells its pictures', () => {
    const d0 = withRects(1);
    const d = { ...d0, canvas: { ...d0.canvas, width: 640, height: 480 } };
    const r = ok(addAnimatedLayer(d, source([80, 120, 60]), { x: 320, y: 240 }, FULL_PROFILE));
    expect(r.doc.timeline!.frames.map(f => f.ms)).toEqual([80, 120, 60]);
    const f = framesLayer(r.doc);
    expect(f).toMatchObject({ id: r.id, name: 'Animation', w: 200, h: 100, source: { asset: blob('c'), count: 3 } });
    expect(ids(r.doc).map(id => f.cells[id].base)).toEqual([0, 1, 2].map(index => ({ from: 'source', index })));
    expect(r.doc.assets[blob('c')]).toEqual(gif);
    expect(parseDocument(r.doc).ok).toBe(true);
  });

  it('re-times a second animation onto the project’s timeline, looping when shorter', () => {
    expect(
      retime(
        [{ ms: 100 }, { ms: 100 }],
        [50, 50, 50, 50, 50].map(ms => ({ ms })),
      ),
    ).toEqual([0, 0, 1, 1, 0]);
    expect(
      retime(
        [{ ms: 30 }, { ms: 30 }, { ms: 30 }],
        [40, 40, 40].map(ms => ({ ms })),
      ),
    ).toEqual([0, 1, 2]);
    expect(retime([], [{ ms: 10 }])).toEqual([0]);
    const d = animated(4);
    const r = ok(addAnimatedLayer(d, source([200, 100], 5), { x: 0, y: 0 }, FULL_PROFILE));
    expect(r.doc.timeline).toBe(d.timeline);
    const cells = framesLayer({ ...r.doc, layers: [r.doc.layers[1]] }).cells;
    expect(ids(d).map(id => cells[id].base)).toEqual([0, 0, 1, 0].map(index => ({ from: 'source', index })));
    expect(parseDocument(r.doc).ok).toBe(true);
  });

  it('is refused beyond the limits, without room, on a large still canvas, or without animation', () => {
    const d0 = withRects(1);
    const d = { ...d0, canvas: { ...d0.canvas, width: 640, height: 480 } };
    const many = source(Array.from({ length: 151 }, () => 20));
    expect(addAnimatedLayer(d, many, { x: 0, y: 0 }, FULL_PROFILE)).toEqual({
      ok: false,
      refusal: { kind: 'frames', limit: 150, count: 151 },
    });
    expect(addAnimatedLayer(d0, source([100]), { x: 0, y: 0 }, FULL_PROFILE)).toMatchObject({
      ok: false,
      refusal: { kind: 'side' },
    });
    const full = withRects(10);
    expect(addAnimatedLayer(full, source([100]), { x: 0, y: 0 }, FULL_PROFILE)).toMatchObject({
      refusal: { kind: 'layers' },
    });
    expect(addAnimatedLayer(d, source([100]), { x: 0, y: 0 }, { ...FULL_PROFILE, animation: null })).toEqual({
      ok: false,
      refusal: { kind: 'animation' },
    });
    expect(addAnimatedLayer(d, source([]), { x: 0, y: 0 }, FULL_PROFILE)).toEqual({ ok: true, doc: d, id: '' });
  });
});
