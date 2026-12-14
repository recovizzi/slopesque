import { describe, expect, test } from 'vitest';
import { dims } from '../test-support.js';
import { placeOf, placeSettled } from './place.js';

// 6 sheets: the cover 0, pages 1…12, the back cover 13; positions 0 (closed) … 7 (last spread) … 8 (closed on its back)
const d = dims(6);

describe('the place heard', () => {
  test('a closed book: its cover, or its back cover', () => {
    expect(placeOf(d, 0, false, 'right')).toEqual([0]);
    expect(placeOf(d, 8, true, 'left')).toEqual([13]);
  });
  test('in landscape, the spread’s pages; the first and the last spread have one', () => {
    expect(placeOf(d, 1, false, 'right')).toEqual([1]);
    expect(placeOf(d, 4, false, 'right')).toEqual([6, 7]);
    expect(placeOf(d, 7, false, 'left')).toEqual([12]);
  });
  test('in portrait, the page looked at', () => {
    expect(placeOf(d, 4, true, 'left')).toEqual([6]);
    expect(placeOf(d, 4, true, 'right')).toEqual([7]);
    expect(placeOf(d, 1, true, 'left')).toEqual([1]);
  });
  test('in portrait, only once the turn or the pan is over', () => {
    expect(placeSettled(false, true, true)).toBe(true);
    expect(placeSettled(true, true, false)).toBe(false);
    expect(placeSettled(true, false, true)).toBe(false);
    expect(placeSettled(true, false, false)).toBe(true);
  });
});
