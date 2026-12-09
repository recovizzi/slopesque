import { Logger } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { Listeners } from '../../src/listeners.js';

describe('Listeners', () => {
  it('calls each listener in the order they were added, one after the other, with the arguments', async () => {
    const seen: string[] = [];
    const l = new Listeners<[id: string]>('test');
    l.add(async id => {
      await new Promise(r => setTimeout(r, 5));
      seen.push(`slow ${id}`);
    });
    l.add(async id => void seen.push(`fast ${id}`));
    await l.call('a');
    expect(seen).toEqual(['slow a', 'fast a']);
  });

  it('does nothing without a listener', async () => {
    await expect(new Listeners<[]>('test').call()).resolves.toBeUndefined();
  });

  it('isolates a throwing listener: logged with the event and its place, the others still get the event', async () => {
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    try {
      const seen: string[] = [];
      const l = new Listeners<[id: string]>('deck changed');
      l.add(async id => void seen.push(`first ${id}`));
      l.add(async () => {
        throw new Error('boom');
      });
      l.add(async id => void seen.push(`third ${id}`));
      await expect(l.call('a')).resolves.toBeUndefined();
      expect(seen).toEqual(['first a', 'third a']);
      expect(error).toHaveBeenCalledTimes(1);
      expect(String(error.mock.calls[0]?.[0])).toMatch(/Listener 2\/3 of "deck changed" failed: .*boom/s);
    } finally {
      error.mockRestore();
    }
  });
});
