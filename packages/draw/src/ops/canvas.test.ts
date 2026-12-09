import { describe, expect, it } from 'vitest';
import { emptyDocument } from '../document.js';
import { makeShape } from '../layers.js';
import { FULL_PROFILE } from '../profile.js';
import { blank, plus, withRects } from '../test-support.js';
import { growCanvas, setBackground, setFormat, setView } from './canvas.js';
import { setTransform } from './layers.js';

describe('canvas and view', () => {
  it('sets the grid, the guides, the background; the same value changes nothing', () => {
    const d = blank();
    expect(setView(d, { grid: 'visible' }).view).toEqual({ grid: 'visible', step: 16, guides: true });
    expect(setView(d, { grid: 'off' })).toBe(d);
    expect(setBackground(d, null).canvas.background).toBeNull();
    expect(setBackground(d, '#ffffffff')).toBe(d);
  });

  it('changes the format with the content anchored at the centre', () => {
    const d = withRects(1);
    const s = setFormat(d, 'square', FULL_PROFILE);
    expect(s.canvas).toMatchObject({ format: 'square', width: 1024, height: 1024 });
    expect(s.layers[0].t).toMatchObject({ x: 100, y: 100 + 128 });
    expect(setFormat(s, 'square', FULL_PROFILE)).toBe(s);
    const anim = emptyDocument({ format: 'free', background: null, animated: true }, FULL_PROFILE);
    expect(setFormat(anim, 'wide', FULL_PROFILE).canvas).toMatchObject({ width: 800, height: 450 });
    expect(setFormat(d, 'free', FULL_PROFILE, { width: 3000, height: 3000 }).canvas).toMatchObject({
      width: 2048,
      height: 2048,
    });
  });

  it('grows « Libre » past its right edge, shifts the layers when it grows to the left, 2048 at most', () => {
    const d = withRects(1);
    const id = d.layers[0].id;
    expect(growCanvas(d, FULL_PROFILE)).toBe(d);
    const right = growCanvas(setTransform(d, id, { x: 1100 }), FULL_PROFILE);
    expect(right.canvas).toMatchObject({ width: 1151, height: 768 });
    const left = growCanvas(setTransform(d, id, { x: -20 }), FULL_PROFILE);
    expect(left.canvas.width).toBe(1024 + 71);
    expect(left.layers[0].t.x).toBe(-20 + 71);
    const far = growCanvas(setTransform(d, id, { x: 5000 }), FULL_PROFILE);
    expect(far.canvas.width).toBe(2048);
  });

  it('never grows a fixed format; an animated « Libre » grows to 800 only', () => {
    let sq = emptyDocument({ format: 'square', background: null, animated: false }, FULL_PROFILE);
    sq = plus(sq, makeShape(sq, { shape: 'rect', w: 10, h: 10, strokeWidth: 0 }, { x: 5000, y: 0 }));
    expect(growCanvas(sq, FULL_PROFILE)).toBe(sq);
    let anim = emptyDocument({ format: 'free', background: null, animated: true }, FULL_PROFILE);
    anim = plus(anim, makeShape(anim, { shape: 'rect', w: 10, h: 10, strokeWidth: 0 }, { x: 5000, y: 0 }));
    expect(growCanvas(anim, FULL_PROFILE).canvas.width).toBe(800);
  });
});
