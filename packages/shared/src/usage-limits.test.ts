import { describe, expect, it } from 'vitest';
import { USAGE_LIMITS } from './usage-limits.js';

describe('USAGE_LIMITS', () => {
  it('keeps the sides and weights the server aims at', () => {
    expect(USAGE_LIMITS).toEqual({
      emoji: { side: 128, maxBytes: 24_000 },
      sticker: { side: 320, maxBytes: 90_000 },
      poll: { side: 480, maxBytes: 100_000 },
      chat: { side: 800, maxBytes: 150_000 },
      proposal: { side: 800, maxBytes: 150_000 },
    });
  });
});
