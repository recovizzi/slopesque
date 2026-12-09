import { describe, expect, it } from 'vitest';
import { emptyDocument, parseDocument } from './document.js';
import { makeFrames, makeInk, makeText, makeVector, makeZone } from './layers.js';
import { FULL_PROFILE } from './profile.js';
import { blank, blob, plus, withImage, withRects } from './test-support.js';
import type { DrawDocument } from './types.js';

const roundTrip = (d: DrawDocument) => parseDocument(JSON.parse(JSON.stringify(d)));
const refused = (json: unknown) => {
  const r = parseDocument(json);
  expect(r.ok).toBe(false);
  return r.ok ? [] : r.issues;
};

describe('emptyDocument', () => {
  it('makes a still « Libre » page of 1024 × 768 with the default palette and view', () => {
    const d = blank();
    expect(d.canvas).toEqual({ format: 'free', width: 1024, height: 768, background: '#ffffffff' });
    expect(d.timeline).toBeNull();
    expect(d.layers).toEqual([]);
    expect(d.palette.before).toBeNull();
    expect(d.view).toEqual({ grid: 'off', step: 16, guides: true });
    expect(roundTrip(d).ok).toBe(true);
  });

  it('starts an animation from scratch: square capped to 800, one 100 ms frame, an empty « Animation » layer', () => {
    const d = emptyDocument({ format: 'square', background: '#ffe9b0ff', animated: true }, FULL_PROFILE);
    expect(d.canvas).toMatchObject({ width: 800, height: 800, background: '#ffe9b0ff' });
    expect(d.timeline?.frames).toHaveLength(1);
    const frame = d.timeline!.frames[0];
    expect(frame.ms).toBe(100);
    expect(d.layers).toHaveLength(1);
    expect(d.layers[0]).toMatchObject({ kind: 'frames', name: 'Animation', w: 800, h: 800, source: null });
    expect(d.layers[0].kind === 'frames' && d.layers[0].cells[frame.id]).toEqual({
      base: { from: 'blank' },
      stamps: [],
    });
    expect(roundTrip(d).ok).toBe(true);
  });

  it('caps every format to the animation side, keeps « Libre » from a picture, transparent background', () => {
    expect(emptyDocument({ format: 'wide', background: null, animated: true }, FULL_PROFILE).canvas).toMatchObject({
      width: 800,
      height: 450,
      background: null,
    });
    expect(emptyDocument({ format: 'sticker', background: null, animated: true }, FULL_PROFILE).canvas.width).toBe(320);
    const free = emptyDocument(
      {
        format: 'free',
        background: null,
        animated: false,
        size: { width: 4000, height: 1000 },
      },
      FULL_PROFILE,
    );
    expect(free.canvas).toMatchObject({ width: 2048, height: 512 });
    const square = emptyDocument(
      { format: 'square', background: null, animated: false, size: { width: 10, height: 10 } },
      FULL_PROFILE,
    );
    expect(square.canvas).toMatchObject({ width: 1024, height: 1024 });
  });

  it('stays still when the profile has no animation', () => {
    const d = emptyDocument({ format: 'free', background: null, animated: true }, { ...FULL_PROFILE, animation: null });
    expect(d.timeline).toBeNull();
    expect(d.canvas.width).toBe(1024);
  });
});

describe('parseDocument', () => {
  it('accepts every layer kind and keeps it as written', () => {
    let d = withImage(withRects(1), 'a', 100);
    d = plus(
      d,
      makeText(
        d,
        { text: 'Bonne nuit', font: 'caveat', size: 64, weight: 400, italic: false, align: 'left' },
        { x: 1, y: 2 },
      ),
    );
    d = plus(d, makeInk(d, { x: 0, y: 0 }));
    d = plus(d, makeVector(d, [], { x: 0, y: 0 }));
    d = plus(d, makeZone(d, { shape: 'ellipse', w: 40, h: 30, mode: 'blur', amount: 8 }, { x: 9, y: 9 }));
    const r = roundTrip(d);
    expect(r.ok && r.doc).toEqual(d);
  });

  it('never throws on garbage', () => {
    for (const j of [null, undefined, 42, 'x', [], { v: 2 }, { v: 1 }]) expect(parseDocument(j).ok).toBe(false);
  });

  it('refuses a missing field (required, even when null), an unknown one, a bad colour, a zero scale', () => {
    const d = withRects(1);
    const { before: _b, ...palette } = d.palette;
    expect(refused({ ...d, palette })[0]).toMatch(/palette\.before/);
    expect(refused({ ...d, extra: 1 }).length).toBeGreaterThan(0);
    expect(refused({ ...d, palette: { ...d.palette, primary: '#FFCC33FF' } })[0]).toMatch(/palette\.primary/);
    expect(refused({ ...d, palette: { ...d.palette, primary: '#ffcc33' } }).length).toBeGreaterThan(0);
    const l = d.layers[0];
    expect(refused({ ...d, layers: [{ ...l, t: { ...l.t, scaleX: 0 } }] })[0]).toMatch(/layers\.0\.t\.scaleX/);
    expect(refused({ ...d, layers: [{ ...l, kind: 'circle' }] }).length).toBeGreaterThan(0);
    expect(
      refused({ ...d, layers: [{ ...l, mask: [{ op: 'erase', pts: [1, 2, 3], size: 4, hardness: 1 }] }] })[0],
    ).toMatch(/pairs/);
  });

  it('refuses broken references: duplicate ids, unknown asset, span or cell on an unknown frame, unknown stamp', () => {
    const d = withRects(2);
    expect(refused({ ...d, layers: [d.layers[0], { ...d.layers[1], id: d.layers[0].id }] })[0]).toMatch(/duplicate id/);
    const img = withImage(blank(), 'b', 10);
    expect(refused({ ...img, assets: {} })[0]).toMatch(/unknown asset/);
    expect(refused({ ...d, layers: [{ ...d.layers[0], span: { from: 'x', to: 'y' } }] })[0]).toMatch(/span/);
    const anim = emptyDocument({ format: 'square', background: null, animated: true }, FULL_PROFILE);
    const f = anim.layers[0];
    if (f.kind !== 'frames') throw new Error('frames');
    const cells = { ...f.cells, nope: { base: { from: 'blank' as const }, stamps: [] } };
    expect(refused({ ...anim, layers: [{ ...f, cells }] })[0]).toMatch(/unknown frame/);
    const frame = anim.timeline!.frames[0].id;
    const stamped = { ...f, cells: { [frame]: { base: { from: 'blank' as const }, stamps: ['s1'] } } };
    expect(refused({ ...anim, layers: [stamped] })[0]).toMatch(/unknown stamp/);
    expect(
      parseDocument({ ...anim, layers: [stamped], stamps: { s1: { element: d.layers[0], mode: 'over' } } }).ok,
    ).toBe(true);
    const twice = { frames: [anim.timeline!.frames[0], anim.timeline!.frames[0]] };
    expect(refused({ ...anim, timeline: twice })[0]).toMatch(/duplicate frame/);
  });

  it('checks the frames layer of a project with its source', () => {
    const anim = emptyDocument({ format: 'square', background: null, animated: true }, FULL_PROFILE);
    const layer = makeFrames(anim, { w: 10, h: 10, source: { asset: blob('c'), count: 3 }, cells: {} }, { x: 0, y: 0 });
    expect(refused(plus(anim, layer))[0]).toMatch(/unknown asset/);
    const ok = { ...plus(anim, layer), assets: { [blob('c')]: { mime: 'image/gif', w: 10, h: 10, bytes: 5 } } };
    expect(parseDocument(ok).ok).toBe(true);
    expect(layer.name).toBe('Animation 2');
  });
});
