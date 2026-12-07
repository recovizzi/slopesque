// The rate limits counted in memory (no Redis): a window counts until it ends, and a window nobody comes back to is
// swept instead of kept for ever.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CacheService } from '../../src/cache/cache.service.js';

const cache = () => new CacheService({ REDIS_URL: undefined } as never);

afterEach(() => vi.useRealTimers());

describe('CacheService.allow without Redis', () => {
  it('allows `count` hits per window, then refuses until the window ends', async () => {
    vi.useFakeTimers();
    const c = cache();
    expect([await c.allow('k', 2, 1000), await c.allow('k', 2, 1000), await c.allow('k', 2, 1000)]).toEqual([
      true,
      true,
      false,
    ]);
    vi.advanceTimersByTime(1001);
    expect(await c.allow('k', 2, 1000)).toBe(true);
  });

  it('sweeps the windows that ended, even of keys that never come back', async () => {
    vi.useFakeTimers();
    const c = cache();
    for (let i = 0; i < 50; i++) await c.allow(`code:10.0.0.${i}`, 10, 60_000);
    expect(c.windows).toBe(50);
    vi.advanceTimersByTime(2 * 60_000);
    await c.allow('another', 10, 60_000);
    expect(c.windows).toBe(1);
  });

  it('keeps a window that has not ended when it sweeps', async () => {
    vi.useFakeTimers();
    const c = cache();
    await c.allow('long', 1, 10 * 60_000);
    await c.allow('short', 1, 1000);
    vi.advanceTimersByTime(2 * 60_000);
    await c.allow('other', 5, 1000);
    expect(await c.allow('long', 1, 10 * 60_000)).toBe(false);
    expect(c.windows).toBe(2);
  });
});
