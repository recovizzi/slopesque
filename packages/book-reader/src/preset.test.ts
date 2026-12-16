import { describe, expect, it } from 'vitest';
import { RenderPresetSchema, resolvePreset as bookResolve } from '@slopesque/book';
import { DEFAULT_PRESET, resolvePreset } from './preset.js';

describe('the render preset', () => {
  it('the default one is a valid preset', () => {
    expect(RenderPresetSchema.safeParse(DEFAULT_PRESET).success).toBe(true);
  });

  it('a book overrides whole groups, the others stay the default', () => {
    const matte = { ...DEFAULT_PRESET.materials, cover: { ...DEFAULT_PRESET.materials.cover, clearcoat: 0 } };
    const p = resolvePreset({ materials: matte });
    expect(p.materials.cover.clearcoat).toBe(0);
    expect(p.curl).toEqual(DEFAULT_PRESET.curl);
    expect(DEFAULT_PRESET.materials.cover.clearcoat).toBe(1);
  });

  it('puts the overrides over it as the book’s rule does (the engine carries no schema)', () => {
    const overrides = {
      staples: { ...DEFAULT_PRESET.staples, count: 3 },
      curl: { ...DEFAULT_PRESET.curl, landing: 0 },
    };
    expect(resolvePreset(overrides)).toEqual(bookResolve(DEFAULT_PRESET, overrides));
    expect(resolvePreset(null)).toEqual(bookResolve(DEFAULT_PRESET, null));
    expect(resolvePreset(null)).not.toBe(DEFAULT_PRESET);
  });
});
