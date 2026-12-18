import { describe, expect, it } from 'vitest';
import { frNumber } from './fr-number.js';

describe('frNumber', () => {
  it('writes a decimal comma, at most the decimals asked, none when whole', () => {
    expect([frNumber(7.25), frNumber(7.25, 2), frNumber(6), frNumber(0.04)]).toEqual(['7,3', '7,25', '6', '0']);
  });
});
