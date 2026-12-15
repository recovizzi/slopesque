// The start's steps: a slow one is named in the log, a quick one says nothing.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SLOW_MS, startupStep } from '../../src/startup.js';

const logger = () => {
  const warn = vi.fn();
  return { warn, log: { warn } };
};

describe('startupStep', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('names a step still waiting, every SLOW_MS', async () => {
    const { warn, log } = logger();
    let done!: () => void;
    const step = startupStep('Postgres', () => new Promise<void>(r => (done = r)), log);
    await vi.advanceTimersByTimeAsync(SLOW_MS * 2 + 1);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[0]?.[0]).toContain('Postgres');
    done();
    await step;
    await vi.advanceTimersByTimeAsync(SLOW_MS * 3);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('says nothing of a quick step, and gives its result or its failure', async () => {
    const { warn, log } = logger();
    await expect(startupStep('Redis', () => Promise.resolve(3), log)).resolves.toBe(3);
    await expect(startupStep('RustFS', () => Promise.reject(new Error('down')), log)).rejects.toThrow('down');
    await vi.advanceTimersByTimeAsync(SLOW_MS * 2);
    expect(warn).not.toHaveBeenCalled();
  });
});
