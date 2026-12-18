// The 2D reader's zoom (spec « Lecteur de secours sans WebGL »): − and + by their steps between ×1 and the most, the
// double page dragged only once zoomed, never past the middle of the view.
import { describe, expect, it } from 'vitest';
import { FLAT_REST, flatTransform, panFlat, zoomFlat } from './flat-zoom.js';

const SIZE = { w: 800, h: 500 };

describe('the 2D zoom', () => {
  it('zooms by steps up to the most, and back to the double page in its place', () => {
    let v = FLAT_REST;
    for (let i = 0; i < 8; i++) v = zoomFlat(v, 1.25, 3, SIZE);
    expect(v.zoom).toBe(3);
    v = panFlat(v, 200, 0, SIZE);
    v = zoomFlat(v, 1 / 1.25, 3, SIZE);
    expect(v.zoom).toBeCloseTo(2.4);
    expect(v.x).toBeCloseTo(160);
    for (let i = 0; i < 8; i++) v = zoomFlat(v, 1 / 1.25, 3, SIZE);
    expect(v).toEqual(FLAT_REST);
    expect(zoomFlat(FLAT_REST, 0.8, 3, SIZE)).toEqual(FLAT_REST);
  });

  it('drags only once zoomed, an edge of the double page at most at the middle of the view', () => {
    expect(panFlat(FLAT_REST, 50, 50, SIZE)).toBe(FLAT_REST);
    const z = zoomFlat(FLAT_REST, 2, 3, SIZE);
    expect(panFlat(z, 300, -100, SIZE)).toEqual({ zoom: 2, x: 300, y: -100 });
    expect(panFlat(z, 5000, -5000, SIZE)).toEqual({ zoom: 2, x: 800, y: -500 });
    expect(flatTransform({ zoom: 2, x: 10, y: -4 })).toBe('translate(10px, -4px) scale(2)');
  });
});
