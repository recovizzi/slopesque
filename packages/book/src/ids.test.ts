import { describe, expect, it } from 'vitest';
import { newUlid, UlidSchema } from './ids.js';

describe('ULIDs', () => {
  it('are 26 characters of Crockford base32', () => {
    for (let i = 0; i < 50; i++) expect(UlidSchema.safeParse(newUlid()).success).toBe(true);
  });
  it('sort by creation', () => {
    const [late, early, middle] = [3_000_000, 1_000_000, 2_000_000].map(t => newUlid(1_700_000_000_000 + t));
    expect([late, early, middle].sort()).toEqual([early, middle, late]);
  });
  it('are random in their tail', () => {
    expect(newUlid(1)).not.toBe(newUlid(1));
  });
  it('takes a random source', () => {
    expect(newUlid(0, () => new Uint8Array(16).fill(31)).slice(10)).toBe('Z'.repeat(16));
  });
  it('are refused when they are not', () => {
    for (const bad of ['', 'abc', 'I'.repeat(26), '8'.repeat(26), newUlid().slice(1), newUlid().toLowerCase()])
      expect(UlidSchema.safeParse(bad).success).toBe(false);
  });
});
