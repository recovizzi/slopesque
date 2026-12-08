// An animated PNG read by the server (openspec: fix-apng, media-storage « PNG animé (APNG) »): its frames composed as
// the APNG specification says (dispose_op, blend_op; checked once against Chromium's decoder, ±1 on a blend), its
// durations (10 ms or less: 100 ms), 8 or 16 bits, a hidden default image; kept animated in WebP by the chat's
// conversion, its default image for a still usage, its first frames when cut (a card's); a broken one refused as
// unreadable, a bomb before anything is allocated, one too large to compose (APNG_MAX_PIXELS) refused in clear. No
// server, no database.
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { APNG_MAX_FRAMES, IMAGE_ERRORS } from '@slopesque/shared';
import { composeApng, readApng } from '../src/media/apng.js';
import { convert } from '../src/media/convert.js';
import { decode } from '../src/media/decode.js';
import { APNG_MAX_PIXELS, APNG_TOO_BIG, FORMATS, MAX_PIXELS } from '../src/media/formats.js';
import { plain, scene, SCENE_DELAYS, SCENE_PAGES, writeApng, type Chunk } from './support/apng-writer.js';

const near = (got: number[], want: number[], by: number) =>
  expect(
    got.every((v, i) => Math.abs(v - want[i]!) <= by),
    `${got.join(',')} ≈ ${want.join(',')}`,
  ).toBe(true);
const read = (body: Buffer, animated = true, cut?: { frames: number; ms: number }) =>
  decode(body, { heic: false, animated, side: 800, square: false, ...(cut ? { cut } : {}) });
/** The pixel (x, y) of page `page` of RGBA pages of `width × height`. */
const pixel = (data: Buffer, width: number, height: number, page: number, x: number, y: number) => {
  const at = ((page * height + y) * width + x) * 4;
  return [...data.subarray(at, at + 4)];
};

describe('an APNG composed', () => {
  for (const [label, o] of [
    ['8 bits', {}],
    ['16 bits', { depth: 16 }],
    ['a hidden default image', { hidden: true }],
  ] as const)
    it(`its frames as shown, their durations (${label})`, async () => {
      const a = readApng(scene(o), APNG_MAX_FRAMES);
      expect(a).toMatchObject({ width: 8, height: 6, loop: 0, delays: SCENE_DELAYS });
      const pages = await composeApng(a, 4, MAX_PIXELS);
      SCENE_PAGES.forEach((at, page) => at.forEach(([x, y, rgba]) => near(pixel(pages, 8, 6, page, x, y), rgba, 1)));
    });

  it('kept animated in WebP for the chat: its pages, durations and loop', async () => {
    const d = await read(scene());
    expect(d).toMatchObject({ format: 'png', animated: true, frames: 4, width: 8, height: 6 });
    const c = await convert(d, FORMATS.chat);
    expect(c).toMatchObject({ animated: true, frames: 4, width: 8, height: 6 });
    const meta = await sharp(c.data, { animated: true }).metadata();
    expect(meta).toMatchObject({ format: 'webp', pages: 4, pageHeight: 6, loop: 0 });
    expect(meta.delay).toEqual(SCENE_DELAYS);
    const { data } = await sharp(c.data, { animated: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const [r, g] = pixel(data, 8, 6, 2, 7, 5); // lossy, 4:2:0 on a tiny picture: green, roughly
    expect(g! > 180 && r! < 120).toBe(true);
    expect(pixel(data, 8, 6, 3, 7, 5)[3]).toBe(0);
    // looping twice stays so
    const twice = await convert(await read(writeApng({ width: 2, height: 2, loop: 2, frames: two() })), FORMATS.emoji);
    expect(await sharp(twice.data, { animated: true }).metadata()).toMatchObject({ pages: 2, loop: 2 });
  });

  it('a still usage keeps its default image; a card keeps its first frames', async () => {
    for (const [o, rgba] of [
      [{}, [255, 0, 0, 255]],
      [{ hidden: true }, [255, 255, 0, 255]],
    ] as const) {
      const d = await read(scene(o), false);
      expect(d).toMatchObject({ animated: false, frames: 1, width: 8, height: 6 });
      near([...(await d.make().ensureAlpha().raw().toBuffer()).subarray(0, 4)], [...rgba], 0);
    }
    expect(await read(scene(), true, { frames: 2, ms: 8000 })).toMatchObject({ animated: true, frames: 2 });
    // 150 ms: its first frame only, still
    expect(await read(scene(), true, { frames: 64, ms: 150 })).toMatchObject({ animated: false, frames: 1 });
  });

  it('a plain PNG is read as before', async () => {
    const png = await sharp({ create: { width: 5, height: 4, channels: 4, background: '#08f' } })
      .png()
      .toBuffer();
    expect(await read(png)).toMatchObject({ format: 'png', animated: false, frames: 1, width: 5, height: 4 });
    // an acTL after the IDAT makes no APNG (the browsers show its default image): a plain PNG
    const late = scene({}, c => c.splice(c.indexOf(at(c, 'IDAT')) + 1, 0, ...c.splice(1, 1)));
    expect(await read(late)).toMatchObject({ format: 'png', animated: false, frames: 1, width: 8, height: 6 });
  });
});

/** Two frames of 2 × 2. */
const two = () => [plain(2, 2, [0, 0, 0, 255]), plain(2, 2, [255, 255, 255, 255])];
const at = (chunks: Chunk[], type: string, nth = 0) => chunks.filter(c => c.type === type)[nth]!;

describe('a broken APNG is unreadable', () => {
  const broken: [string, Buffer][] = [
    ['a frame off the canvas', scene({}, c => at(c, 'fcTL', 2).data.writeUInt32BE(7, 12))],
    ['a first frame not whole', scene({}, c => at(c, 'fcTL').data.writeUInt32BE(4, 4))],
    ['a sequence number skipped', scene({}, c => at(c, 'fdAT', 1).data.writeUInt32BE(9, 0))],
    ['a frame without data', scene({}, c => c.splice(c.indexOf(at(c, 'fdAT', 1)), 1))],
    ['fewer frames than acTL says', scene({}, c => at(c, 'acTL').data.writeUInt32BE(5, 0))],
    ['more frames than acTL says', scene({}, c => at(c, 'acTL').data.writeUInt32BE(3, 0))],
    ['an unknown dispose_op', scene({}, c => (at(c, 'fcTL', 1).data[24] = 3))],
    ['no IDAT', scene({ hidden: true }, c => c.splice(c.indexOf(at(c, 'IDAT')), 1))],
    ['a frame of garbage', scene({}, c => at(c, 'fdAT').data.fill(7, 4))],
    ['a chunk cut short', scene().subarray(0, 120)],
    [
      `more than ${APNG_MAX_FRAMES} frames`,
      writeApng({
        width: 1,
        height: 1,
        frames: Array.from({ length: APNG_MAX_FRAMES + 1 }, () => plain(1, 1, [0, 0, 0, 0])),
      }),
    ],
  ];
  for (const [label, body] of broken)
    it(label, async () => {
      await expect(read(body)).rejects.toThrow(IMAGE_ERRORS.unreadable);
    });

  it('a decompression bomb, refused before anything is allocated', async () => {
    // 20 000 × 20 000 announced, four frames: 1 600 megapixels, its data a few bytes
    const bomb = writeApng({ width: 2, height: 2, frames: [...two(), ...two()] }, c => {
      at(c, 'IHDR').data.writeUInt32BE(20_000, 0);
      at(c, 'IHDR').data.writeUInt32BE(20_000, 4);
      for (const f of c.filter(x => x.type === 'fcTL')) {
        f.data.writeUInt32BE(20_000, 4);
        f.data.writeUInt32BE(20_000, 8);
      }
    });
    const t = performance.now();
    await expect(read(bomb)).rejects.toThrow(IMAGE_ERRORS.unreadable);
    await expect(composeApng(readApng(bomb, APNG_MAX_FRAMES), 4, MAX_PIXELS)).rejects.toThrow('too many pixels');
    expect(performance.now() - t).toBeLessThan(1000);
  });

  it('too large to compose: refused in clear past APNG_MAX_PIXELS, kept when cut short of it', async () => {
    // a 1000 × 1000 canvas, its first frame whole and then 1 × 1 frames: 30 megapixels composed, a small file
    const big = writeApng({
      width: 1000,
      height: 1000,
      frames: [plain(1000, 1000, [0, 0, 255, 255]), ...Array.from({ length: 29 }, () => plain(1, 1, [255, 0, 0, 255]))],
    });
    expect(1000 * 1000 * 30).toBeGreaterThan(APNG_MAX_PIXELS);
    await expect(read(big)).rejects.toThrow(APNG_TOO_BIG);
    const cut = await read(big, true, { frames: 20, ms: 60_000 }); // 20 megapixels
    expect(cut).toMatchObject({ animated: true, frames: 20, width: 1000, height: 1000 });
  });
});
