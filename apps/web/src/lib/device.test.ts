// @vitest-environment happy-dom
// The device's memory: the glass's tone of Dessin's interface (openspec add-draw-motion): dark by default, an unknown
// or old value brought back to it, frost kept.
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { glassMode, loadDevice, saveDevice } from './device';

beforeEach(() => localStorage.clear());
afterEach(() => localStorage.clear());

describe('Device.glass', () => {
  test('dark by default, frost once chosen and saved', async () => {
    expect((await loadDevice()).glass).toBe('dark');
    await saveDevice({ ...(await loadDevice()), glass: 'frost' });
    expect((await loadDevice()).glass).toBe('frost');
  });
  test('a value it does not know is the default', async () => {
    localStorage.setItem('slp-device', JSON.stringify({ glass: 'neon' }));
    expect((await loadDevice()).glass).toBe('dark');
    expect(glassMode('frost')).toBe('frost');
    expect(glassMode(undefined)).toBe('dark');
    expect(glassMode(3)).toBe('dark');
  });
});
