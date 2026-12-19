// @vitest-environment happy-dom
// The sixteen fonts (spec « Texte et polices »): their order (the handwritten ones first, the six easy to read last),
// files and licences, their CSS families, a host's font's; the loader (a fake FontFace: happy-dom has none): each
// font's faces declared and loaded once, a failure still ready (its fallback), a host's font asked of the page's
// fonts, again when the host declares it.
import { FONT_KEYS } from '@slopesque/draw';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { EASY_FONTS, FONT_FAMILIES, FONTS, fontBytes, fontFiles, fontLabel, fontOf, fontStack } from './families';
import { drawFonts, FontLoader } from './load';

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
  const asked: string[] = [];
  const faces = {
    add: (f: FontFace) => void added.push(f as never),
    load: (font: string) => (asked.push(font), Promise.resolve([])),
  };
  const l = new FontLoader(
    () => faces,
    (family, source, d) => new FakeFace(family, source, d) as never,
  );
  return { l, added, asked };
}

describe('the families', () => {
  test('sixteen, in the model’s order, the four handwritten ones first, the six easy to read last', () => {
    expect(FONTS.map(f => f.key)).toEqual([...FONT_KEYS]);
    expect(FONTS).toHaveLength(16);
    expect(FONTS.slice(10).map(f => f.label)).toEqual([
      'Andika',
      'Atkinson Hyperlegible',
      'Lexend',
      'Nunito',
      'Baloo 2',
      'Playpen Sans',
    ]);
    expect(FONTS.slice(10).every(f => EASY_FONTS.has(f.key))).toBe(true);
    expect(FONTS.slice(0, 10).some(f => EASY_FONTS.has(f.key))).toBe(false);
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
    expect(FONT_FAMILIES.playpen).toBe("'Playpen Sans', cursive");
    expect(FONT_FAMILIES.baloo).toBe("'Baloo 2', sans-serif");
    expect(fontFiles('baloo').map(f => f.weight)).toEqual(['400 800']);
    expect(fontFiles('andika').map(f => f.weight)).toEqual(['400', '700']);
  });

  test('a host’s font: its family (quotes left out), then sans-serif; its name its family', () => {
    expect(fontStack('book:Ma Police')).toBe("'Ma Police', sans-serif");
    expect(fontStack(`book:L'"Évasion\\`)).toBe("'LÉvasion', sans-serif");
    expect(fontLabel('book:Ma Police')).toBe('Ma Police');
    expect(fontLabel('lexend')).toBe('Lexend');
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

  test('a host’s font: its faces asked of the page (regular, bold, italic), none declared files; asked again', async () => {
    const { l, added, asked } = loader();
    const ready = vi.fn();
    l.onReady(ready);
    const before = l.generation();
    await l.load(['book:Ma Police']);
    expect(added).toEqual([]);
    expect(asked).toEqual([
      "16px 'Ma Police', sans-serif",
      "bold 16px 'Ma Police', sans-serif",
      "italic 16px 'Ma Police', sans-serif",
    ]);
    expect(l.ready('book:Ma Police')).toBe(true);
    await l.load(['book:Ma Police']);
    expect(asked).toHaveLength(3);
    await l.refresh(['book:Ma Police', 'inter']);
    expect(asked).toHaveLength(6);
    expect(added).toEqual([]); // a bundled font is never asked again
    expect(l.generation()).toBe(before + 2);
    expect(ready).toHaveBeenCalledTimes(2);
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
