// A published book's link preview picture (openspec: add-book-app, book-publish « Aperçu de lien par Open Graph »,
// « Une couverture très détaillée »): 1200 × 630 JPEG on the colour behind the book, at most OG_MAX_BYTES — a cover
// that would weigh more at the usual quality encoded again lower. No server, no database.
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PRESENTATION, NIGHT_BLUE, type Presentation } from '@slopesque/book';
import { OG_MAX_BYTES, OG_QUALITIES, ogImage } from '../src/books/og-image.js';

const W = 1200,
  H = 630;
const solid: Presentation = {
  ...DEFAULT_PRESENTATION,
  background: { kind: 'solid', color: '#f3ede2', intensity: 'normal' },
};
const hex = (rgb: number[]) => `#${rgb.map(c => c.toString(16).padStart(2, '0')).join('')}`;
/** The colour at (x, y) of a JPEG, each channel rounded to the nearest 8 (the encoding's rounding). */
async function at(jpeg: Buffer, x: number, y: number) {
  const { data, info } = await sharp(jpeg).raw().toBuffer({ resolveWithObject: true });
  const i = (y * info.width + x) * info.channels;
  return [...data.subarray(i, i + 3)];
}
const near = (a: number[], b: string) =>
  a.every((c, i) => Math.abs(c - parseInt(b.slice(1 + 2 * i, 3 + 2 * i), 16)) <= 6);

describe('the preview picture', () => {
  it('holds a square cover whole on the colour behind the book: a solid background’s, else the night blue', async () => {
    const cover = await sharp({ create: { width: 64, height: 64, channels: 3, background: '#c03030' } })
      .webp()
      .toBuffer();
    for (const [p, behind] of [
      [solid, '#f3ede2'],
      [DEFAULT_PRESENTATION, NIGHT_BLUE],
    ] as const) {
      const og = await ogImage(cover, p);
      const meta = await sharp(og).metadata();
      expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', W, H]);
      expect(near(await at(og, 10, 10), behind), hex(await at(og, 10, 10))).toBe(true);
      expect(near(await at(og, W / 2, H / 2), '#c03030')).toBe(true);
    }
  });

  it('weighs at most ~550 KB: a very detailed cover is encoded again at a lower quality, still 1200 × 630', async () => {
    // a cover of coloured noise, each channel of each pixel on or off: the hardest picture there is for a JPEG
    const noise = Buffer.from(randomBytes(W * H * 3).map(b => (b & 1 ? 255 : 0)));
    const cover = await sharp(noise, { raw: { width: W, height: H, channels: 3 } })
      .webp({ lossless: true })
      .toBuffer();
    const usual = await sharp(noise, { raw: { width: W, height: H, channels: 3 } })
      .jpeg({ quality: OG_QUALITIES[0], mozjpeg: true })
      .toBuffer();
    expect(usual.length).toBeGreaterThan(OG_MAX_BYTES);
    const og = await ogImage(cover, solid);
    expect(og.length).toBeLessThanOrEqual(OG_MAX_BYTES);
    expect(og.length).toBeGreaterThan(OG_MAX_BYTES / 2); // one step lower, not the lowest at once
    const meta = await sharp(og).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', W, H]);
  });

  it('keeps the usual quality for an ordinary cover', async () => {
    const cover = await sharp({ create: { width: 400, height: 600, channels: 3, background: '#2d6a8f' } })
      .webp()
      .toBuffer();
    const og = await ogImage(cover, DEFAULT_PRESENTATION);
    const usual = await sharp(cover)
      .resize(W, H, { fit: 'contain', background: NIGHT_BLUE })
      .flatten({ background: NIGHT_BLUE })
      .jpeg({ quality: OG_QUALITIES[0], mozjpeg: true })
      .toBuffer();
    expect(og.equals(usual)).toBe(true);
  });
});
