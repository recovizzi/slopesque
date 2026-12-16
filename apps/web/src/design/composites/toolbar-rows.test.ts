// A column that wraps: the rows its owner's height holds, at least one, at most its buttons.
import { expect, test } from 'vitest';
import { toolbarRows } from './toolbar-rows';

const BAR = { item: 26, gap: 2, chrome: 6 };

test('the rows the height holds, gaps between them', () => {
  expect(toolbarRows({ ...BAR, room: 6 + 5 * 26 + 4 * 2, count: 12 })).toBe(5);
  expect(toolbarRows({ ...BAR, room: 6 + 5 * 26 + 4 * 2 - 1, count: 12 })).toBe(4);
});

test('never more rows than buttons, never fewer than one', () => {
  expect(toolbarRows({ ...BAR, room: 1000, count: 12 })).toBe(12);
  expect(toolbarRows({ ...BAR, room: 10, count: 12 })).toBe(1);
  expect(toolbarRows({ ...BAR, room: 300, count: 0 })).toBe(1);
  expect(toolbarRows({ ...BAR, item: 0, room: 300, count: 4 })).toBe(1);
});
