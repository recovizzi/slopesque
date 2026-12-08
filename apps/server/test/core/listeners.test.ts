import { describe, expect, it } from 'vitest';
import { Listeners } from '../../src/listeners.js';

describe('Listeners', () => {
  it('calls each listener in the order they were added, one after the other, with the arguments', async () => {
    const seen: string[] = [];
    const l = new Listeners<[id: string]>();
    l.add(async id => {
      await new Promise(r => setTimeout(r, 5));
      seen.push(`slow ${id}`);
    });
    l.add(async id => void seen.push(`fast ${id}`));
    await l.call('a');
    expect(seen).toEqual(['slow a', 'fast a']);
  });

  it('does nothing without a listener, and lets a failure go up to the caller (the later ones are not called)', async () => {
    await expect(new Listeners<[]>().call()).resolves.toBeUndefined();
    const l = new Listeners<[]>();
    let after = false;
    l.add(async () => {
      throw new Error('boom');
    });
    l.add(async () => void (after = true));
    await expect(l.call()).rejects.toThrow('boom');
    expect(after).toBe(false);
  });
});
