// CrownRating's scale (openspec add-proposals-app, ui-library « Couronnes d'envie »): what a pointer at x gives (the
// halves, the gaps, past the ends), what a key gives, each crown's fill, where a mark stands, the words said.
import { describe, expect, test } from 'vitest';
import { clampRating, crownFill, fillEdge, keyedValue, markAt, ratingText, tenths, valueAt } from './crown-scale';

// five crowns of 26 px, 2 px apart, from x = 8
const ROW = Array.from({ length: 5 }, (_, i) => ({ left: 8 + 28 * i, right: 34 + 28 * i }));

describe('valueAt', () => {
  test('the left half of crown i gives 2i + 1, the right half 2i + 2', () => {
    expect([8, 20, 21, 34].map(x => valueAt(x, ROW, false))).toEqual([1, 1, 2, 2]);
    expect(valueAt(70, ROW, false)).toBe(5); // the third crown's left half: two crowns and a half
    expect(valueAt(140, ROW, false)).toBe(10);
  });

  test('a gap gives the crown before it full; past the last crown, 10', () => {
    expect(valueAt(35, ROW, false)).toBe(2);
    expect(valueAt(119, ROW, false)).toBe(8);
    expect(valueAt(500, ROW, false)).toBe(10);
  });

  test('before the first crown: 0 while dragging, nothing otherwise', () => {
    expect(valueAt(7, ROW, true)).toBe(0);
    expect(valueAt(-50, ROW, true)).toBe(0);
    expect(valueAt(7, ROW, false)).toBeNull();
    expect(valueAt(10, [], true)).toBeNull();
  });
});

describe('keyedValue', () => {
  test('arrows ±1, Page ±2, Début 0, Fin 10, a digit itself; held to 0–10', () => {
    expect(['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown'].map(k => keyedValue(k, 6))).toEqual([7, 7, 5, 5]);
    expect(['PageUp', 'PageDown', 'Home', 'End'].map(k => keyedValue(k, 6))).toEqual([8, 4, 0, 10]);
    expect(['0', '3', '9'].map(k => keyedValue(k, 6))).toEqual([0, 3, 9]);
    expect([keyedValue('ArrowRight', 10), keyedValue('PageDown', 1)]).toEqual([10, 0]);
  });

  test('any other key: null', () => {
    expect(['a', 'Enter', 'Tab', ' ', 'F1'].map(k => keyedValue(k, 6))).toEqual([null, null, null, null, null]);
  });

  test('clampRating rounds and holds', () => {
    expect([clampRating(-3), clampRating(4.4), clampRating(12)]).toEqual([0, 4, 10]);
  });
});

describe('the fill and the marks', () => {
  test('each crown filled by half crowns, an average continuously', () => {
    expect([0, 1, 2, 3, 4].map(i => crownFill(7, i))).toEqual([1, 1, 1, 0.5, 0]);
    expect([0, 1, 2, 3, 4].map(i => crownFill(6.4, i)).map(f => Math.round(f * 10) / 10)).toEqual([1, 1, 1, 0.2, 0]);
  });

  test('the shape spans 3 → 21 of the 24-wide grid', () => {
    expect([fillEdge(0), fillEdge(0.5), fillEdge(1)]).toEqual([0.125, 0.5, 0.875]);
  });

  test('a mark ends in its crown: a half in its middle, a whole one at its right edge, 0 at the first’s left', () => {
    expect(markAt(7)).toEqual({ i: 3, x: 0.5 });
    expect(markAt(8)).toEqual({ i: 3, x: 0.875 });
    expect(markAt(0)).toEqual({ i: 0, x: 0.125 });
    expect(markAt(10)).toEqual({ i: 4, x: 0.875 });
    expect(markAt(6.4).i).toBe(3);
    expect(markAt(6.4).x).toBeCloseTo(0.275);
  });
});

describe('the words', () => {
  test('mine in crowns and out of 10, the others’ average to one decimal', () => {
    expect(ratingText(7, 6.4)).toBe('3,5 couronnes sur 5 (7 sur 10) ; moyenne des autres 6,4 sur 10');
    expect(ratingText(3, null)).toBe('1,5 couronne sur 5 (3 sur 10)');
    expect(ratingText(0, 5.56)).toBe('0 couronne sur 5 (0 sur 10) ; moyenne des autres 5,6 sur 10');
    expect(ratingText(null, null)).toBe('Pas encore d’avis');
    expect(tenths(8)).toBe('8');
  });
});
