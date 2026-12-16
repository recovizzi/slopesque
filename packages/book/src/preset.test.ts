// The render preset read back: a preset saved before a setting existed takes that setting's default.
import { describe, expect, it } from 'vitest';
import {
  RenderOverridesSchema,
  RenderPresetSchema,
  PERFECT_BOUND,
  resolvePreset,
  SOFT_COVER,
  STAPLES,
} from './schema/preset.js';
import { PRESET } from './test-support.js';

describe('render preset, older', () => {
  it('reads a preset saved before the held page’s settings: their defaults', () => {
    const { followMs: _f, deadZone: _d, grabZone: _g, ...curl } = PRESET.curl;
    const read = RenderPresetSchema.parse({ ...PRESET, curl });
    expect([read.curl.followMs, read.curl.deadZone, read.curl.grabZone]).toEqual([70, 0.04, 0.5]);
    expect(RenderOverridesSchema.parse({ curl }).curl?.grabZone).toBe(0.5);
  });

  it('reads a preset saved before the soft cover: its group by default; overrides without it keep the base’s', () => {
    const { softCover: _c, ...older } = PRESET;
    const read = RenderPresetSchema.parse(older);
    expect(read.softCover).toEqual(SOFT_COVER);
    expect(read.softCover).not.toBe(SOFT_COVER);
    expect('softCover' in RenderOverridesSchema.parse({ curl: PRESET.curl })).toBe(false);
    const own = { ...SOFT_COVER, stiffness: 2 };
    expect(RenderOverridesSchema.parse({ softCover: own }).softCover).toEqual(own);
    expect(resolvePreset(PRESET, { softCover: own }).softCover.stiffness).toBe(2);
  });

  it('reads a preset saved before the staples: their group by default; an override changes it whole', () => {
    const { staples: _s, ...older } = PRESET;
    const read = RenderPresetSchema.parse(older);
    expect(read.staples).toEqual(STAPLES);
    expect(read.staples).not.toBe(STAPLES);
    expect([STAPLES.count, STAPLES.inset]).toEqual([2, 0.25]);
    expect('staples' in RenderOverridesSchema.parse({ curl: PRESET.curl })).toBe(false);
    const three = { ...STAPLES, count: 3 };
    expect(resolvePreset(PRESET, { staples: three }).staples.count).toBe(3);
    expect(RenderOverridesSchema.safeParse({ staples: { ...STAPLES, color: 'silver' } }).success).toBe(false);
  });

  it('reads a preset saved before the perfect bound block: its group by default', () => {
    const { perfectBound: _p, ...older } = PRESET;
    expect(RenderPresetSchema.parse(older).perfectBound).toEqual(PERFECT_BOUND);
    expect('perfectBound' in RenderOverridesSchema.parse({ curl: PRESET.curl })).toBe(false);
    expect(resolvePreset(PRESET, { perfectBound: { riseCm: 0, reachCm: 1 } }).perfectBound.riseCm).toBe(0);
  });
});
