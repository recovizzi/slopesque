import { tierOf } from '@slopesque/engines';
import { expect, test } from 'vitest';
import { GLYPH_SRC } from './hieroglyphs';

test('every step of the credit has its hieroglyph', () => {
  const codes = new Set<string>();
  for (let n = 1; n <= 1000; n++) {
    codes.add(tierOf(n).code);
    codes.add(tierOf(-n).code);
  }
  expect(codes.size).toBe(8);
  for (const code of codes) expect(GLYPH_SRC[code], code).toEqual(expect.stringContaining('.png'));
});
