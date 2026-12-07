import { describe, expect, it } from 'vitest';
import { DEFAULT_HUES, MIN_HUE_GAP, defaultHue, hueColor, hueDistance } from './colors.js';

describe('hues', () => {
  it('measures the gap around the wheel', () => {
    expect(hueDistance(350, 10)).toBe(20);
    expect(hueDistance(10, 350)).toBe(20);
    expect(hueDistance(0, 180)).toBe(180);
    expect(hueDistance(90, 90)).toBe(0);
  });
  it('gives the first default hue to the first player, the next free one to the others', () => {
    expect(defaultHue([])).toBe(222);
    expect(defaultHue([222])).toBe(DEFAULT_HUES[1]);
    expect(defaultHue([222, 4])).toBe(DEFAULT_HUES[2]);
  });
  it('skips a default hue too close to a taken one', () => {
    expect(defaultHue([222 + MIN_HUE_GAP - 1])).toBe(DEFAULT_HUES[1]);
  });
  it('with every default hue taken, takes the hue farthest from all of them', () => {
    const hue = defaultHue(DEFAULT_HUES);
    expect(DEFAULT_HUES.every(t => hueDistance(hue, t) >= MIN_HUE_GAP)).toBe(true);
    const gap = (h: number) => Math.min(...DEFAULT_HUES.map(t => hueDistance(h, t)));
    for (let h = 0; h < 360; h++) expect(gap(hue)).toBeGreaterThanOrEqual(gap(h));
  });
  it('writes a hue as a matte colour', () => {
    expect(hueColor(221.6)).toBe('hsl(222 58% 50%)');
  });
});
