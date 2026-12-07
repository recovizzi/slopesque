import { describe, expect, it } from 'vitest';
import { intents } from './intents.js';

describe('proposal:rate', () => {
  const ok = (value: unknown) => intents['proposal:rate'].safeParse({ id: 1, value }).success;
  it('takes a whole number from 0 to RATING_MAX (10), no other value', () => {
    for (const v of [0, 1, 5, 10]) expect(ok(v)).toBe(true);
    for (const v of [-1, 11, 0.5, 4.5, NaN, Infinity, '5', null, undefined]) expect(ok(v)).toBe(false);
  });
});
