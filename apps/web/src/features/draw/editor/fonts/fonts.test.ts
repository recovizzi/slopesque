// @vitest-environment happy-dom
// The ten fonts (spec « Texte et polices »): their order (the handwritten ones first), files and licences, their CSS
// families; the loader (a fake FontFace: happy-dom has none): each font's faces declared and loaded once, a failure
// still ready (its fallback); the measure: Fabric's line box once the font is ready, the estimate before.
import { estimateText, FONT_KEYS, FULL_PROFILE, makeText, emptyDocument, type FontKey } from '@slopesque/draw';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { FONT_FAMILIES, FONTS, fontBytes, fontFiles, fontOf } from './families';
import { drawFonts, FontLoader } from './load';
import { currentMeasure, LINE_BOX } from './measure';

afterEach(() => vi.unstubAllGlobals());

class FakeFace {
  static made: FakeFace[] = [];
  constructor(
    readonly family: string,
    readonly source: string,
    readonly descriptors: FontFaceDescriptors,
  ) {
    FakeFace.made.push(this);
  }
  load() {
    return this.family === 'Pacifico' ? Promise.reject(new Error('404')) : Promise.resolve(this);
  }
}

function loader() {
  FakeFace.made = [];
  const added: FakeFace[] = [];
  const faces = { add: (f: FontFace) => void added.push(f as never) };
  const l = new FontLoader(
    () => faces,
    (family, source, d) => new FakeFace(family, source, d) as never,
  );
  return { l, added };
}

describe('the families', () => {
  test('ten, in the model’s order, the four handwritten ones first', () => {
    expect(FONTS.map(f => f.key)).toEqual([...FONT_KEYS]);
    expect(FONTS.filter(f => f.handwritten).map(f => f.label)).toEqual([
      'Caveat',
      'Patrick Hand',
      'Pacifico',
      'Permanent Marker',
    ]);
    expect(FONTS.slice(0, 4).every(f => f.handwritten) && FONTS.slice(4).every(f => !f.handwritten)).toBe(true);
  });

  test('each one its woff2 files and its licence; bold where the family has it', () => {
    for (const f of FONTS) {
      expect(f.files.length).toBeGreaterThan(0);
      for (const file of f.files) expect(file.url).toMatch(/\.woff2$/);
      expect(f.licence).toMatch(/(OFL|LICENSE)\.txt$/);
    }
    expect(fontFiles('inter').map(f => f.weight)).toEqual(['400', '700']);
    expect(fontFiles('caveat').map(f => f.weight)).toEqual(['400 700']);
    expect(fontOf('marker').licenceName).toBe('Apache License 2.0');
    expect(fontOf('lora').licenceName).toBe('SIL Open Font License 1.1');
  });

  test('their CSS families, the generic one after', () => {
    expect(FONT_FAMILIES.caveat).toBe("'Caveat', cursive");
    expect(FONT_FAMILIES.mono).toBe("'JetBrains Mono', monospace");
    expect(FONT_FAMILIES.playfair).toBe("'Playfair Display', serif");
  });

  test('the bytes of a font’s files, for the SVG', async () => {
    const fetched: string[] = [];
    vi.stubGlobal('fetch', (url: string) => {
      fetched.push(url);
      return Promise.resolve(new Response(new Uint8Array([1, 2, 3])));
    });
    const got = await fontBytes('inter');
    expect(fetched).toEqual(fontFiles('inter').map(f => f.url));
    expect(got.map(g => g.bytes.byteLength)).toEqual([3, 3]);
  });
});

describe('the loader', () => {
  test('declares each file of a font with its weight, once, and says when it is ready', async () => {
    const { l, added } = loader();
    expect(l.ready('inter')).toBe(false);
    await l.load(['inter', 'caveat', 'inter']);
    expect(added.map(f => `${f.family} ${f.descriptors.weight}`)).toEqual(['Inter 400', 'Inter 700', 'Caveat 400 700']);
    expect(added[0].source).toBe(`url("${fontFiles('inter')[0].url}")`);
    expect(l.ready('inter') && l.ready('caveat')).toBe(true);
    await l.load(['inter']);
    expect(added).toHaveLength(3);
  });

  test('a font that fails is ready all the same (its fallback paints), said in the console', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { l } = loader();
    await expect(l.load(['pacifico'])).resolves.toBeUndefined();
    expect(l.ready('pacifico')).toBe(true);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  test('without FontFace (an old browser, this test’s page): ready, nothing thrown', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await drawFonts.load(['bebas']);
    expect(drawFonts.ready('bebas')).toBe(true);
    warn.mockRestore();
  });
});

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
