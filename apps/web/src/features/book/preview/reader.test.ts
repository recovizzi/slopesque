// The engine's module loaded on demand (spec T-104): one import for the panel's life, a failed one tried again.
import { describe, expect, it, vi } from 'vitest';
import { once } from './reader';

describe('loading the engine', () => {
  it('a failed import is not kept: the next call imports again, then the module is kept', async () => {
    const load = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('chunk lost'))
      .mockResolvedValue('engine');
    const get = once(load);
    await expect(get()).rejects.toThrow('chunk lost');
    expect(await get()).toBe('engine');
    expect(await get()).toBe('engine');
    expect(load).toHaveBeenCalledTimes(2);
  });
});
