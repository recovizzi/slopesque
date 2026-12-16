// The render preset read back: a preset saved before a setting existed takes that setting's default.
import { describe, expect, it } from 'vitest';
import { RenderOverridesSchema, RenderPresetSchema, SOFT_COVER_CM, SOFT_COVER_FINISHES } from './schema/preset.js';
import { PRESET } from './test-support.js';

describe('render preset, older', () => {
  it('reads a preset saved before the held page’s settings: their defaults', () => {
    const { followMs: _f, deadZone: _d, grabZone: _g, ...curl } = PRESET.curl;
    const read = RenderPresetSchema.parse({ ...PRESET, curl });
    expect([read.curl.followMs, read.curl.deadZone, read.curl.grabZone]).toEqual([70, 0.04, 0.5]);
    expect(RenderOverridesSchema.parse({ curl }).curl?.grabZone).toBe(0.5);
  });

  it('reads a preset saved before the soft cover: its thickness and its two finishes by default', () => {
    const { softCoverCm: _s, ...book } = PRESET.book;
    const { softCover: _c, ...materials } = PRESET.materials;
    const read = RenderPresetSchema.parse({ ...PRESET, book, materials });
    expect(read.book.softCoverCm).toBe(SOFT_COVER_CM);
    expect(read.materials.softCover).toEqual(SOFT_COVER_FINISHES);
    expect(read.materials.softCover).not.toBe(SOFT_COVER_FINISHES);
    expect(RenderOverridesSchema.parse({ materials }).materials?.softCover.paper.clearcoat).toBe(0);
  });
});
