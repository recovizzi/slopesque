// The render preset read in its current form only: every group and setting required, none given a default; the
// author's overrides carry whole groups, a group they lack stays the base's.
import { describe, expect, it } from 'vitest';
import { RenderOverridesSchema, RenderPresetSchema, resolvePreset } from './preset.js';
import { PRESET } from '../test-support.js';

describe('render preset, its forms', () => {
  it('refuses a preset without one of its groups or settings', () => {
    expect(RenderPresetSchema.parse(PRESET)).toEqual(PRESET);
    for (const group of ['softCover', 'staples', 'perfectBound'] as const) {
      const { [group]: _, ...lacking } = PRESET;
      expect(RenderPresetSchema.safeParse(lacking).success, group).toBe(false);
    }
    const { followMs: _f, ...curl } = PRESET.curl;
    expect(RenderPresetSchema.safeParse({ ...PRESET, curl }).success).toBe(false);
    const { gutterCm: _g, ...book } = PRESET.book;
    expect(RenderPresetSchema.safeParse({ ...PRESET, book }).success).toBe(false);
  });

  it('overrides: whole groups, none put in place of a lacking one; a group lacking a setting refused', () => {
    expect('softCover' in RenderOverridesSchema.parse({ curl: PRESET.curl })).toBe(false);
    const own = { ...PRESET.softCover, stiffness: 2 };
    expect(resolvePreset(PRESET, { softCover: own }).softCover.stiffness).toBe(2);
    expect(resolvePreset(PRESET, { staples: { ...PRESET.staples, count: 3 } }).staples.count).toBe(3);
    expect(resolvePreset(PRESET, { perfectBound: { riseCm: 0, reachCm: 1 } }).perfectBound.riseCm).toBe(0);
    expect(RenderOverridesSchema.safeParse({ staples: { ...PRESET.staples, color: 'silver' } }).success).toBe(false);
    const { grabZone: _z, ...curl } = PRESET.curl;
    expect(RenderOverridesSchema.safeParse({ curl }).success).toBe(false);
  });
});
