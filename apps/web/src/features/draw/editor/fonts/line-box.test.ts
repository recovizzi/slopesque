// @vitest-environment happy-dom
// The measure of a text layer once its font is ready: Fabric's line box, the widest line at its size; the model's
// estimate before.
import { estimateText, FULL_PROFILE, makeText, emptyDocument, type FontKey } from '@slopesque/draw';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { drawFonts } from '../../../../fonts';
import { currentMeasure, LINE_BOX } from './measure';

afterEach(() => vi.unstubAllGlobals());

describe('the measure', () => {
  const doc = emptyDocument({ format: 'free', background: null, animated: false }, FULL_PROFILE);
  const text = (font: FontKey, s: string) =>
    makeText(doc, { text: s, font, size: 40, weight: 400, italic: false, align: 'left' }, { x: 0, y: 0 });

  test('before its font is ready: the model’s estimate', () => {
    const l = text('lora', 'Bonne nuit');
    expect(currentMeasure()(l)).toEqual(estimateText(l));
  });

  test('ready: the widest line at its size, Fabric’s line box', async () => {
    const fonts: string[] = [];
    // 100 px a character at the measuring size (400 px)
    const ctx = { font: '', measureText: (s: string) => (fonts.push(ctx.font), { width: s.length * 100 }) };
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        getContext() {
          return ctx;
        }
      },
    );
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await drawFonts.load(['fredoka']);
    warn.mockRestore();
    const l = { ...text('fredoka', 'Bonne\nnuit Inès'), italic: true, weight: 700 };
    const box = currentMeasure()(l);
    expect(box.w).toBe(9 * 100 * (40 / 400)); // « nuit Inès »
    expect(box.h).toBeCloseTo(40 * LINE_BOX * (l.lineHeight + 1));
    expect(fonts[0]).toBe("italic 700 400px 'Fredoka', sans-serif");
    expect(currentMeasure()(l)).toBe(box); // remembered for this layer
  });
});
