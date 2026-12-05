// The GIF's dithering (Floyd–Steinberg against the common palette; spec draw-app « Télécharger », proposal default 25):
// flat areas in the palette's own colours (or within NEAR of one) stay clean, even beside a gradient; a gradient
// between two palette colours is spread so that its local mean follows the source (no band); transparent pixels take
// the transparent index and leak no error.
import { describe, expect, test } from 'vitest';
import { ditherer, NEAR, type Palette } from './dither';

/** RGBA pixels of `w` × `h`, each from `at(x, y)`. */
function image(w: number, h: number, at: (x: number, y: number) => [number, number, number, number]) {
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.set(at(x, y), (y * w + x) * 4);
  return out;
}

const BW: Palette = [
  [0, 0, 0, 255],
  [255, 255, 255, 255],
];

describe('dithering to the palette', () => {
  test('a flat area in a palette colour stays clean beside a gradient', () => {
    const palette: Palette = [...BW, [200, 30, 40, 255]];
    // left half: the red of the palette; right half: a grey gradient (dithered black and white)
    const px = image(40, 20, x => (x < 20 ? [200, 30, 40, 255] : [((x - 20) * 255) / 19, (x - 20) * 13, 128, 255]));
    const out = ditherer(palette)(px, 40, 20);
    for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) expect(out[y * 40 + x]).toBe(2);
    const right = [...out].filter((_, i) => i % 40 >= 20);
    expect(new Set(right).size).toBeGreaterThan(1);
  });

  test(`a colour within ${NEAR} of a palette colour takes it, undithered`, () => {
    const palette: Palette = [...BW, [100, 150, 200, 255]];
    const px = image(16, 16, (x, y) => [100 + ((x + y) % 3), 150 - (x % 2), 200 + NEAR, 255]);
    expect(new Set(ditherer(palette)(px, 16, 16))).toEqual(new Set([2]));
  });

  test('a grey between black and white is spread: its local mean follows the source, never a band', () => {
    const w = 64;
    const h = 32;
    const px = image(w, h, x => [
      Math.round((x * 255) / (w - 1)),
      Math.round((x * 255) / (w - 1)),
      Math.round((x * 255) / (w - 1)),
      255,
    ]);
    const out = ditherer(BW)(px, w, h);
    // over each block of 8 columns, the share of white follows the grey's mean
    for (let bx = 0; bx < w; bx += 8) {
      let white = 0;
      let grey = 0;
      for (let y = 0; y < h; y++)
        for (let x = bx; x < bx + 8; x++) {
          white += out[y * w + x]!;
          grey += px[(y * w + x) * 4]! / 255;
        }
      expect(Math.abs(white - grey) / (8 * h)).toBeLessThan(0.08);
    }
    // the middle columns mix both colours (without dithering they would all be one)
    const middle = [...out].filter((_, i) => i % w >= 28 && i % w < 36);
    expect(middle.filter(v => v === 1).length / middle.length).toBeGreaterThan(0.3);
    expect(middle.filter(v => v === 0).length / middle.length).toBeGreaterThan(0.3);
  });

  test('transparent pixels take the transparent index and pass on no error', () => {
    const palette: Palette = [[0, 0, 0, 0], ...BW];
    // a column of mid grey beside transparent columns, alpha under half beside opaque white
    const px = image(6, 4, x => (x === 0 ? [128, 128, 128, 255] : x < 3 ? [9, 9, 9, 40] : [255, 255, 255, 255]));
    const out = ditherer(palette)(px, 6, 4);
    for (let y = 0; y < 4; y++) {
      expect([out[y * 6 + 1], out[y * 6 + 2]]).toEqual([0, 0]);
      expect([out[y * 6 + 3], out[y * 6 + 4], out[y * 6 + 5]]).toEqual([2, 2, 2]);
      expect([1, 2]).toContain(out[y * 6]);
    }
  });

  test('without a transparent index, a transparent pixel takes its nearest colour', () => {
    const out = ditherer(BW)(
      image(2, 1, () => [250, 250, 250, 0]),
      2,
      1,
    );
    expect([...out]).toEqual([1, 1]);
  });
});
