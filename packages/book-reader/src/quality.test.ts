import { describe, expect, it } from 'vitest';
import { initialQuality, newGovernor, sampleFrame, segmentsFor } from './quality.js';

describe('the adaptive quality', () => {
  it('starts by the device: the panel, a phone, the rest', () => {
    const q = { default: 'high', mobileDefault: 'medium', panelDefault: 'medium' } as const;
    expect(initialQuality(q, { panel: true, mobile: false })).toBe('medium');
    expect(initialQuality(q, { panel: false, mobile: true })).toBe('medium');
    expect(initialQuality(q, { panel: false, mobile: false })).toBe('high');
  });

  it('frames over 20 ms for 2 s: one level down, never up again by itself', () => {
    let g = newGovernor('high');
    for (let t = 0; t <= 2100; t += 25) g = sampleFrame(g, t, 25, 20);
    expect(g.level).toBe('medium');
    for (let t = 2100; t <= 8000; t += 5) g = sampleFrame(g, t, 5, 20);
    expect(g.level).toBe('medium');
    let short = newGovernor('high');
    for (let t = 0; t <= 1500; t += 25) short = sampleFrame(short, t, 25, 20);
    expect(short.level).toBe('high');
  });

  it('the sheets’ grid by level', () => {
    expect(segmentsFor('high', [48, 12])).toEqual([48, 12]);
    expect(segmentsFor('medium', [48, 12])).toEqual([32, 8]);
    expect(segmentsFor('low', [48, 12])).toEqual([24, 6]);
  });
});
