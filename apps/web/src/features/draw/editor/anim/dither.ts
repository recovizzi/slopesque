// A frame's pixels to the GIF's palette indices with Floyd–Steinberg error diffusion (spec draw-app « Télécharger »,
// proposal default 25: the GIF dithered by default). gifenc maps each pixel to its nearest colour with no dithering:
// gradients and photos band. Here each opaque pixel takes the palette colour nearest to it plus the error carried
// from its neighbours, and passes on its own error — 7/16 right, 3/16 below left, 5/16 below, 1/16 below right —, in a
// serpentine scan (every other row right to left: no diagonal drift). What stays exact:
// - a pixel already of a palette colour — or within `NEAR` of one on each channel: the quantizer averages a colour with
//   its few anti-aliased neighbours — takes it and passes on no error, whatever it was handed: flat areas in the
//   palette's own colours (most drawings) stay clean, their edges too;
// - a pixel under half opaque takes the transparent index (the GIF's 1-bit alpha) and passes on nothing.
// The nearest colour is looked up through a cache of 32 × 64 × 32 RGB cells (each cell's answer computed once, for the
// first colour that falls in it): the search stays cheap per pixel, and the diffusion corrects what a cell's
// approximation costs; the cache is kept from frame to frame (one palette for the whole GIF). Measured in Node on an
// 800 × 800 frame: ≈ 50 ms for flat colours, ≈ 180 ms for a gradient over every colour (gifenc's mapping: 30 to
// 45 ms). Pure: tested on its own, run in the GIF worker.

/** A palette as gifenc gives it: `[r, g, b]` or `[r, g, b, a]` per index. */
export type Palette = readonly (readonly number[])[];

/** The alpha below which a pixel is transparent (gifenc's `oneBitAlpha`: 127). */
const ALPHA_CUT = 128;

/** Floyd–Steinberg's weights, out of 16. */
const RIGHT = 7 / 16;
const BELOW_LEFT = 3 / 16;
const BELOW = 5 / 16;
const BELOW_RIGHT = 1 / 16;

/** How far (on each channel) a pixel may be from a palette colour and still be that colour, undithered. */
export const NEAR = 3;

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : (v + 0.5) | 0);

/** The cache's cell of a colour: 5 bits of red, 6 of green, 5 of blue. */
const cellOf = (r: number, g: number, b: number) => ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);

/** Passes on the error `v` of the channel at `e` (`d3`: three cells forward, in the scan's direction). */
function spread(here: Float32Array, next: Float32Array, e: number, d3: number, v: number) {
  here[e + d3] += v * RIGHT;
  next[e - d3] += v * BELOW_LEFT;
  next[e] += v * BELOW;
  next[e + d3] += v * BELOW_RIGHT;
}

/** The palette indices of `rgba` (`w` × `h`), dithered. */
export type Ditherer = (rgba: Uint8ClampedArray | Uint8Array, w: number, h: number) => Uint8Array;

/** What dithers frames to `palette`: its lookups made once, its nearest-colour cache kept from frame to frame. */
export function ditherer(palette: Palette): Ditherer {
  const n = palette.length;
  const transparent = palette.findIndex(c => c.length > 3 && c[3] < ALPHA_CUT);
  const opaque = Int16Array.from(palette.flatMap((c, i) => (c.length > 3 && c[3] < ALPHA_CUT ? [] : [i])));
  const [pr, pg, pb] = [0, 1, 2].map(ch => Int16Array.from(palette, c => c[ch]));
  // the cells holding two palette colours or more: there a colour's own index is looked up exactly
  const seen = new Uint8Array(1 << 16);
  const exact = new Map<number, number>();
  for (const i of opaque) {
    const cell = cellOf(pr[i], pg[i], pb[i]);
    seen[cell] = Math.min(2, seen[cell] + 1);
    const key = (pr[i] << 16) | (pg[i] << 8) | pb[i];
    if (!exact.has(key)) exact.set(key, i);
  }
  const cache = new Int16Array(1 << 16).fill(-1);
  const nearest = (r: number, g: number, b: number) => {
    const cell = cellOf(r, g, b);
    let best = cache[cell];
    if (best >= 0) return best;
    let dist = Infinity;
    for (const i of opaque) {
      const dr = r - pr[i];
      const dg = g - pg[i];
      const db = b - pb[i];
      const d = 2 * dr * dr + 4 * dg * dg + 3 * db * db; // weighted like the eye (green counts most)
      if (d < dist) {
        dist = d;
        best = i;
      }
    }
    cache[cell] = best;
    return best;
  };
  /** The palette colour this pixel already is (exactly, or within `NEAR`), or -1. */
  const own = (r: number, g: number, b: number) => {
    if (seen[cellOf(r, g, b)] > 1) {
      const hit = exact.get((r << 16) | (g << 8) | b);
      if (hit !== undefined) return hit;
    }
    const i = nearest(r, g, b);
    return Math.abs(r - pr[i]) <= NEAR && Math.abs(g - pg[i]) <= NEAR && Math.abs(b - pb[i]) <= NEAR ? i : -1;
  };
  const none = Math.max(0, transparent);

  return (rgba, w, h) => {
    const out = new Uint8Array(w * h);
    if (!opaque.length || n === 0) return out.fill(none);
    // the errors carried to this row and to the next, three channels, a cell of margin on each side
    let here = new Float32Array((w + 2) * 3);
    let next = new Float32Array((w + 2) * 3);
    for (let y = 0; y < h; y++) {
      const dir = y % 2 === 0 ? 1 : -1;
      const d3 = dir * 3;
      for (let k = 0; k < w; k++) {
        const x = dir > 0 ? k : w - 1 - k;
        const p = y * w + x;
        const q = p * 4;
        if (transparent >= 0 && rgba[q + 3] < ALPHA_CUT) {
          out[p] = none;
          continue;
        }
        const r = rgba[q];
        const g = rgba[q + 1];
        const b = rgba[q + 2];
        const already = own(r, g, b);
        if (already >= 0) {
          out[p] = already;
          continue;
        }
        const e = (x + 1) * 3;
        const tr = clamp(r + here[e]);
        const tg = clamp(g + here[e + 1]);
        const tb = clamp(b + here[e + 2]);
        const i = nearest(tr, tg, tb);
        out[p] = i;
        spread(here, next, e, d3, tr - pr[i]);
        spread(here, next, e + 1, d3, tg - pg[i]);
        spread(here, next, e + 2, d3, tb - pb[i]);
      }
      [here, next] = [next, here];
      next.fill(0);
    }
    return out;
  };
}
