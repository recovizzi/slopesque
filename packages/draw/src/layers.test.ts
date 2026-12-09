import { describe, expect, it } from 'vitest';
import { FULL_PROFILE } from './profile.js';
import { emptyDocument } from './document.js';
import {
  baseOf,
  makeComp,
  makeFrames,
  makeImage,
  makeInk,
  makeShape,
  makeText,
  makeVector,
  makeZone,
} from './layers.js';
import { blob } from './test-support.js';

describe('baseOf', () => {
  it('carries exactly the fields every layer kind has, whatever the kind', () => {
    const d = emptyDocument({ format: 'square', background: null, animated: false }, FULL_PROFILE);
    const at = { x: 10, y: 20 };
    const layers = [
      makeShape(d, { shape: 'rect', w: 10, h: 10, strokeWidth: 1 }, at),
      makeText(d, { text: 'a', font: 'inter', size: 20, weight: 400, italic: false, align: 'left' }, at),
      makeInk(d, at),
      makeVector(d, [], at),
      makeImage(d, { asset: blob('a'), w: 1, h: 1 }, at),
      makeFrames(d, { w: 1, h: 1, source: null, cells: {} }, at),
      makeZone(d, { shape: 'rect', w: 1, h: 1, mode: 'blur', amount: 1 }, at),
      makeComp(d, { layers: [], timeline: { frames: [{ id: 'f', ms: 100 }] }, playback: 'loop' }),
    ];
    const shared = layers.map(l => Object.keys(l)).reduce((a, k) => a.filter(x => k.includes(x)));
    for (const l of layers) {
      const b = baseOf(l);
      expect(Object.keys(b).sort()).toEqual(shared.filter(k => k !== 'kind').sort());
      for (const [k, v] of Object.entries(b)) expect(l[k as keyof typeof b]).toBe(v);
    }
  });
});
