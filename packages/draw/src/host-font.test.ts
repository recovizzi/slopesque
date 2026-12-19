import { describe, expect, it } from 'vitest';
import { HOST_FONT_PREFIX, TextFontSchema, hostFamily, hostFontKey, isHostFont } from './index.js';

describe('a host font key', () => {
  it('is stored as book: then the family', () => {
    expect(HOST_FONT_PREFIX).toBe('book:');
    expect(hostFontKey('Ma Police')).toBe('book:Ma Police');
  });

  it('is told from a bundled key and gives its family back', () => {
    const key = hostFontKey('Ma Police');
    expect(isHostFont(key)).toBe(true);
    expect(isHostFont('inter')).toBe(false);
    expect(hostFamily(key)).toBe('Ma Police');
  });

  it('is what the schema accepts', () => {
    expect(TextFontSchema.safeParse(hostFontKey('Ma Police')).success).toBe(true);
    expect(TextFontSchema.safeParse(HOST_FONT_PREFIX).success).toBe(false);
  });
});
