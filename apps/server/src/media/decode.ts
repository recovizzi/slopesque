// A received file read as a picture (openspec: media-storage, Formats reçus): its format told by its bytes
// (@slopesque/shared sniffImage), refused by name when it is not one we take; decoded by sharp, by libheif-js for a HEIC
// (LGPL-3.0, WebAssembly: sharp's prebuilt libheif reads AVIF only), by bmp-ts for a BMP, by apng.ts for an animated
// PNG kept animated (sharp reads only its default image: fix-apng). In memory only: the file is never written
// anywhere. A still picture is decoded once (oriented, reduced to the largest size kept) into raw pixels that every
// try of the conversion starts from; an animation is read again by sharp at each try (an APNG: its frames composed
// once, raw, as pages).
import sharp, { type Sharp } from 'sharp';
import { decode as decodeBmp } from 'bmp-ts';
import { APNG_MAX_FRAMES, IMAGE_ERRORS, sniffImage, unsupportedFormat, type ImageFormat } from '@slopesque/shared';
import { UserError } from '../errors.js';
import { composeApng, readApng } from './apng.js';
import { APNG_MAX_PIXELS, APNG_TOO_BIG, MAX_PIXELS } from './formats.js';

export interface Decoded {
  format: ImageFormat;
  /** Its size, oriented (one picture of an animation). */
  width: number;
  height: number;
  animated: boolean;
  /** Its pictures (1: still; more: an animation). */
  frames: number;
  /** A new pipeline on the picture, oriented, at most the `side` asked for decode(). */
  make: () => Sharp;
  /** The size of one picture of what `make` gives (a still one: reduced to `side`). */
  made: { width: number; height: number };
  /** An animation whose durations and loop its pages don't carry (an APNG, raw): given to the encoder. */
  timing?: { delay: number[]; loop: number };
}
interface Pixels {
  data: Buffer;
  width: number;
  height: number;
  channels: 3 | 4;
}

const unreadable = () => new UserError(IMAGE_ERRORS.unreadable);

/** A HEIC's main picture as RGBA pixels (the WebAssembly module is loaded at the first one). */
async function heic(body: Buffer): Promise<Pixels> {
  const { default: libheif } = await import('libheif-js/wasm-bundle.js');
  const decoder = new libheif.HeifDecoder();
  try {
    const images = decoder.decode(body); // throws on a file that is not a HEIC: the decoder is freed all the same
    try {
      const image = images.find(i => i.is_primary()) ?? images[0];
      if (!image) throw unreadable();
      const width = image.get_width(),
        height = image.get_height();
      if (!width || !height || width * height > MAX_PIXELS) throw unreadable();
      const data = await new Promise<Uint8ClampedArray>((ok, ko) =>
        image.display({ data: new Uint8ClampedArray(width * height * 4), width, height }, r =>
          r ? ok(r.data) : ko(unreadable()),
        ),
      );
      return { data: Buffer.from(data.buffer, data.byteOffset, data.byteLength), width, height, channels: 4 };
    } finally {
      for (const i of images) i.free();
    }
  } finally {
    decoder.decoder.delete();
  }
}

/** A BMP as pixels: RGBA when it has a real alpha channel (32 bits, not all transparent), else RGB. */
function bmp(body: Buffer): Pixels {
  const d = decodeBmp(body, { toRGBA: true, maxResolutionInMP: MAX_PIXELS / 1_000_000 });
  let alpha = false;
  if (d.bitPP === 32) for (let i = 3; i < d.data.length && !alpha; i += 4) alpha = d.data[i] !== 0;
  if (alpha) return { data: d.data, width: d.width, height: d.height, channels: 4 };
  const rgb = Buffer.alloc(d.width * d.height * 3);
  for (let i = 0, j = 0; j < rgb.length; i += 4, j += 3) d.data.copy(rgb, j, i, i + 3);
  return { data: rgb, width: d.width, height: d.height, channels: 3 };
}

/** The format of a file, by its bytes, or why it is refused (`heic`: HEIC turned on). */
export function formatOf(body: Buffer, heic: boolean) {
  const sniffed = sniffImage(body.subarray(0, 65_536));
  if (!sniffed) throw unreadable();
  if ('refused' in sniffed) throw new UserError(unsupportedFormat(sniffed.refused, heic));
  if (sniffed.format === 'heic' && !heic) throw new UserError(IMAGE_ERRORS.heicOff);
  return sniffed;
}

/** How many pictures of an animation fit in `ms` and `frames` (its delays, in ms; at least one). */
export function framesWithin(delays: readonly number[] | undefined, pages: number, frames: number, ms: number) {
  let n = 0,
    t = 0;
  while (n < Math.min(pages, frames)) {
    t += delays?.[n] ?? 100;
    if (n > 0 && t > ms) break;
    n++;
  }
  return Math.max(1, n);
}

/** Reads a file for a conversion. `side`: the largest size that will be asked (`square`: its short side); `cut`: an
 *  animation's pictures kept at most (their number, their duration: the rest is cut). */
export async function decode(
  body: Buffer,
  o: { heic: boolean; animated: boolean; side: number; square: boolean; cut?: { frames: number; ms: number } },
): Promise<Decoded> {
  const sniffed = formatOf(body, o.heic);
  const { format } = sniffed;
  try {
    let input: Sharp, width: number, height: number;
    if (format === 'heic' || format === 'bmp') {
      const p = format === 'heic' ? await heic(body) : bmp(body);
      ({ width, height } = p);
      input = sharp(p.data, { raw: { width, height, channels: p.channels } });
    } else if (format === 'png' && sniffed.animated && o.animated) {
      // an APNG kept animated: its frames composed here (its first ones only when cut)
      const a = readApng(body, APNG_MAX_FRAMES);
      const n = o.cut ? framesWithin(a.delays, a.frames.length, o.cut.frames, o.cut.ms) : a.frames.length;
      const pixels = a.width * a.height * n;
      if (pixels > APNG_MAX_PIXELS && pixels <= MAX_PIXELS) throw new UserError(APNG_TOO_BIG);
      const data = await composeApng(a, n, APNG_MAX_PIXELS);
      ({ width, height } = a);
      const timing = { delay: a.delays.slice(0, n), loop: a.loop };
      const raw = { width, height: height * n, channels: 4, pageHeight: height } as const;
      if (n > 1) {
        const make = () => sharp(data, { raw, animated: true });
        return { format, width, height, animated: true, frames: n, make, made: { width, height }, timing };
      }
      input = sharp(data, { raw });
    } else {
      const animated = o.animated && sniffed.animated;
      const meta = await sharp(body, { animated, limitInputPixels: MAX_PIXELS, failOn: 'none' }).metadata();
      const frames =
        o.cut && (meta.pages ?? 1) > 1
          ? framesWithin(meta.delay, meta.pages!, o.cut.frames, o.cut.ms)
          : (meta.pages ?? 1);
      // cut: only its first pictures read (one: a still picture)
      const kept = o.cut ? { pages: frames, animated: animated && frames > 1 } : { animated };
      const open = () => sharp(body, { ...kept, limitInputPixels: MAX_PIXELS, failOn: 'none' }).rotate();
      width = meta.autoOrient.width;
      height = meta.pageHeight && (meta.pages ?? 1) > 1 ? meta.pageHeight : meta.autoOrient.height;
      if (frames > 1) return { format, width, height, animated: true, frames, make: open, made: { width, height } };
      input = open();
    }
    // a still picture: decoded once, at the largest size that will be kept
    const { data, info } = await input
      .resize(o.side, o.side, { fit: o.square ? 'outside' : 'inside', withoutEnlargement: true })
      .toColourspace('srgb')
      .raw({ depth: 'uchar' })
      .toBuffer({ resolveWithObject: true });
    const raw = { width: info.width, height: info.height, channels: info.channels };
    return { format, width, height, animated: false, frames: 1, make: () => sharp(data, { raw }), made: raw };
  } catch (e) {
    if (e instanceof UserError) throw e;
    throw unreadable();
  }
}
