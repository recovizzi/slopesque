import { expect, test } from 'vitest';
import { consoleGuard } from './console';

test('an undeclared message is reported once, then forgotten', () => {
  const g = consoleGuard();
  g.record([new Error('boom')]);
  g.record(['a', 1]);
  expect(g.take()).toEqual(['boom', 'a 1']);
  expect(g.take()).toEqual([]);
});

test('a declared message is kept quiet and the declaration ends with the test', () => {
  const g = consoleGuard();
  g.expect(/not wrapped in act/);
  g.record(['Warning: update not wrapped in act(...)']);
  expect(g.take()).toEqual([]);
  g.record(['Warning: update not wrapped in act(...)']);
  expect(g.take()).toHaveLength(1);
});
