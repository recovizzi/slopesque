// The arrow keys of a choosing group, without a DOM: which item a key reaches.
import { describe, expect, test } from 'vitest';
import { arrowIndex, tabStop } from './arrows';

const open4 = [false, false, false, false];

describe('arrowIndex', () => {
  test('next and previous, round the ends', () => {
    expect(arrowIndex('ArrowRight', 1, open4)).toBe(2);
    expect(arrowIndex('ArrowDown', 3, open4)).toBe(0);
    expect(arrowIndex('ArrowLeft', 0, open4)).toBe(3);
    expect(arrowIndex('ArrowUp', 2, open4)).toBe(1);
  });
  test('the disabled items are skipped; none to reach: null', () => {
    const off = [false, true, true, false];
    expect(arrowIndex('ArrowRight', 0, off)).toBe(3);
    expect(arrowIndex('ArrowLeft', 3, off)).toBe(0);
    expect(arrowIndex('ArrowRight', 0, [false, true])).toBeNull();
    expect(arrowIndex('Home', 1, off)).toBe(0);
    expect(arrowIndex('End', 0, off)).toBe(3);
    expect(arrowIndex('Home', 0, off)).toBeNull();
  });
  test('nothing chosen: from the first, or the last', () => {
    expect(arrowIndex('ArrowRight', -1, open4)).toBe(0);
    expect(arrowIndex('ArrowLeft', -1, open4)).toBe(3);
  });
  test('a row of tabs: only Left and Right; other keys: null', () => {
    expect(arrowIndex('ArrowDown', 0, open4, true)).toBeNull();
    expect(arrowIndex('ArrowRight', 0, open4, true)).toBe(1);
    expect(arrowIndex('Enter', 0, open4)).toBeNull();
    expect(arrowIndex('ArrowRight', 0, [])).toBeNull();
  });
});

test('tabStop: the chosen item, else the first that is not disabled', () => {
  expect(tabStop(2, open4)).toBe(2);
  expect(tabStop(-1, [true, false])).toBe(1);
  expect(tabStop(0, [true, false])).toBe(1);
});
