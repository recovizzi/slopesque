import { expect, test } from 'vitest';
import { formatBytes } from './bytes';

test('Ko from 1, Mo with a decimal under 10 and none past, 1 024-based', () => {
  expect([0, 10, 300 * 1024, 1000 * 1024].map(formatBytes)).toEqual(['1 Ko', '1 Ko', '300 Ko', '1000 Ko']);
  expect([1024 * 1024, 1.44 * 1024 * 1024, 2.5 * 1024 * 1024, 18.3 * 1024 * 1024].map(formatBytes)).toEqual([
    '1 Mo',
    '1,4 Mo',
    '2,5 Mo',
    '18 Mo',
  ]);
});
