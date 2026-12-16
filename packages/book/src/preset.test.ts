// The render preset read back: a preset saved before a setting existed takes that setting's default.
import { describe, expect, it } from 'vitest';
import { RenderOverridesSchema, RenderPresetSchema } from './schema/preset.js';
import { PRESET } from './test-support.js';

describe('render preset, older', () => {
  it('reads a preset saved before the held page’s settings: their defaults', () => {
    const { followMs: _f, deadZone: _d, grabZone: _g, ...curl } = PRESET.curl;
    const read = RenderPresetSchema.parse({ ...PRESET, curl });
    expect([read.curl.followMs, read.curl.deadZone, read.curl.grabZone]).toEqual([70, 0.04, 0.5]);
    expect(RenderOverridesSchema.parse({ curl }).curl?.grabZone).toBe(0.5);
  });
});
