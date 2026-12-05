// The animation files of the animation steps: a GIF made here (gifenc, resolved from apps/web, which depends on it) and
// the counts read in the files the app produces — a GIF's frames by its image descriptors, an animated WebP's by its
// ANMF chunks.
import { createRequire } from 'node:module';
import path from 'node:path';
import { ROOT } from '../lib.mjs';

const { GIFEncoder, quantize, applyPalette } = createRequire(path.join(ROOT, 'apps/web/package.json'))('gifenc');

/** A GIF of `n` frames (`w` × `h`, 100 ms each): a block of the frame's colour walking across a dark ground. */
export function makeGif(n, w = 120, h = 80) {
  const gif = GIFEncoder();
  for (let i = 0; i < n; i++) {
    const rgba = new Uint8Array(w * h * 4);
    const x0 = Math.round(((w - 30) * i) / Math.max(1, n - 1));
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const on = x >= x0 && x < x0 + 30 && y >= 20 && y < 60;
        rgba.set(on ? [255, (i * 20) % 256, 64 + ((i * 11) % 160), 255] : [24, 32, 48, 255], (y * w + x) * 4);
      }
    const palette = quantize(rgba, 16);
    gif.writeFrame(applyPalette(rgba, palette), w, h, { palette, delay: 100 });
  }
  gif.finish();
  return Buffer.from(gif.bytes());
}

/** Skips the sub-blocks from `at`; the offset after them. */
function skip(b, at) {
  while (b[at] !== 0) at += b[at] + 1;
  return at + 1;
}

/** A GIF's size and number of frames (its image descriptors); null when it is no GIF. */
export function parseGif(b) {
  if (b.subarray(0, 3).toString() !== 'GIF') return null;
  const width = b.readUInt16LE(6),
    height = b.readUInt16LE(8);
  let at = 13 + (b[10] & 0x80 ? 3 * 2 ** ((b[10] & 7) + 1) : 0),
    frames = 0;
  while (at < b.length && b[at] !== 0x3b) {
    if (b[at] === 0x21) at = skip(b, at + 2);
    else if (b[at] === 0x2c) {
      frames++;
      const local = b[at + 9] & 0x80 ? 3 * 2 ** ((b[at + 9] & 7) + 1) : 0;
      at = skip(b, at + 10 + local + 1);
    } else return null;
  }
  return { width, height, frames };
}

/** An animated WebP's number of frames (its ANMF chunks); null when it is no WebP. */
export function parseWebp(b) {
  if (b.subarray(0, 4).toString() !== 'RIFF' || b.subarray(8, 12).toString() !== 'WEBP') return null;
  let at = 12,
    frames = 0,
    animated = false;
  while (at + 8 <= b.length) {
    const type = b.subarray(at, at + 4).toString(),
      size = b.readUInt32LE(at + 4);
    if (type === 'VP8X') animated = (b[at + 8] & 2) !== 0;
    if (type === 'ANMF') frames++;
    at += 8 + size + (size % 2);
  }
  return { animated, frames };
}
