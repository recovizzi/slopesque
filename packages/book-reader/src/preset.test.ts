import { describe, expect, it } from 'vitest';
import { RenderPresetSchema, resolvePreset as bookResolve } from '@slopesque/book';
import { DEFAULT_PRESET, resolvePreset } from './preset.js';

describe('the render preset', () => {
  it('the default one is a valid preset', () => {
    expect(RenderPresetSchema.safeParse(DEFAULT_PRESET).success).toBe(true);
  });

  it('a book overrides whole groups, the others stay the default', () => {
    const matte = { ...DEFAULT_PRESET.materials, cover: { ...DEFAULT_PRESET.materials.cover, clearcoat: 0 } };
    const p = resolvePreset(DEFAULT_PRESET, { materials: matte });
    expect(p.materials.cover.clearcoat).toBe(0);
    expect(p.curl).toEqual(DEFAULT_PRESET.curl);
    expect(DEFAULT_PRESET.materials.cover.clearcoat).toBe(1);
  });

  it('is the book’s own rule, from its zod-free entry (one copy, one order of arguments)', () => {
    expect(resolvePreset).toBe(bookResolve);
    expect(resolvePreset(DEFAULT_PRESET, null)).toEqual(DEFAULT_PRESET);
    expect(resolvePreset(DEFAULT_PRESET, null)).not.toBe(DEFAULT_PRESET);
  });
});
