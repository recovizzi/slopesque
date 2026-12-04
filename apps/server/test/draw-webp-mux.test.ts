// The animated WebP Dessin sends (openspec add-draw-app, design.md § 9 and § 15): still WebP frames encoded by sharp
// (lossy, lossless, lossy with alpha — what a browser's convertToBlob writes), assembled by @slopesque/draw's muxer,
// are read back by sharp with their frames, delays and loop, told animated by sniffImage, and kept animated by the
// server's own decoding and conversion. No server, no database.
import sharp, { type WebpOptions } from 'sharp';
import { describe, expect, it } from 'vitest';
import { muxAnimatedWebp, readStillWebp } from '@slopesque/draw';
import { sniffImage } from '@slopesque/shared';
import { convert } from '../src/media/convert.js';
import { decode } from '../src/media/decode.js';
import { FORMATS } from '../src/media/formats.js';

const SIDE = 24;
const still = (background: { r: number; g: number; b: number; alpha: number }, o: WebpOptions) =>
  sharp({ create: { width: SIDE, height: SIDE, channels: 4, background } })
    .webp(o)
    .toBuffer();

/** The centre pixel of page `page` (RGBA). */
async function centre(webp: Uint8Array, page: number) {
  const { data, info } = await sharp(webp, { page }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const at = (Math.floor(info.height / 2) * info.width + Math.floor(info.width / 2)) * 4;
  return [...data.subarray(at, at + 4)];
}

const near = (got: number[], want: number[]) => got.forEach((v, i) => expect(Math.abs(v - want[i])).toBeLessThan(8));

describe('an animated WebP from the muxer', async () => {
  const frames = [
    { webp: await still({ r: 255, g: 0, b: 0, alpha: 1 }, { quality: 92 }), ms: 80 },
    { webp: await still({ r: 0, g: 255, b: 0, alpha: 1 }, { lossless: true }), ms: 120 },
    { webp: await still({ r: 0, g: 0, b: 255, alpha: 0.5 }, { quality: 92, alphaQuality: 100 }), ms: 1000 },
  ];
  const muxed = muxAnimatedWebp(
    frames.map(f => ({ webp: new Uint8Array(f.webp), ms: f.ms })),
    { width: SIDE, height: SIDE, loop: 0, background: null },
  );
  const file = Buffer.from(muxed);

  it('is made of the three kinds of still WebP', () => {
    expect(frames.map(f => readStillWebp(new Uint8Array(f.webp)).chunks.map(c => c.tag))).toEqual([
      ['VP8 '],
      ['VP8L'],
      ['ALPH', 'VP8 '],
    ]);
  });

  it('is read by sharp: three pages, their delays, looping forever, each picture intact', async () => {
    const meta = await sharp(file, { animated: true }).metadata();
    expect(meta).toMatchObject({ format: 'webp', pages: 3, pageHeight: SIDE, width: SIDE, loop: 0, hasAlpha: true });
    expect(meta.delay).toEqual([80, 120, 1000]);
    near(await centre(muxed, 0), [255, 0, 0, 255]);
    near(await centre(muxed, 1), [0, 255, 0, 255]);
    near(await centre(muxed, 2), [0, 0, 255, 128]);
  });

  it('is told animated by its bytes', () => {
    expect(sniffImage(muxed)).toEqual({ format: 'webp', animated: true });
  });

  it('stays animated through the server’s decoding and conversion (the chat’s target)', async () => {
    const t = FORMATS.chat;
    const d = await decode(file, { heic: false, animated: t.animated, side: t.side, square: false });
    expect(d).toMatchObject({ format: 'webp', animated: true, frames: 3, width: SIDE, height: SIDE });
    const c = await convert(d, t);
    expect(c).toMatchObject({ animated: true, frames: 3, width: SIDE, height: SIDE });
    const meta = await sharp(c.data, { animated: true }).metadata();
    expect(meta).toMatchObject({ format: 'webp', pages: 3, loop: 0 });
    expect(meta.delay).toEqual([80, 120, 1000]);
    near(await centre(c.data, 1), [0, 255, 0, 255]);
  });
});
