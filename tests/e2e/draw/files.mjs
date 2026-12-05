// The animation files of the animation steps: a GIF made here (gifenc, resolved from apps/web, which depends on it) and
// what is read in the files the app produces — a GIF's frames by its image descriptors, an animated WebP's by its
// ANMF chunks (their durations, the ANIM loop count), an APNG's by its acTL and fcTL chunks (their delays, the sequence
// numbers, every chunk's CRC) — and how a browser decodes them (`decodeFrames`: ImageDecoder, frame by frame).
import { createRequire } from 'node:module';
import { crc32 } from 'node:zlib';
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

/** An animated WebP: its animation flag, its frames (ANMF chunks), their durations (ms), its loop count (0: forever);
 *  null when it is no WebP. */
export function parseWebp(b) {
  if (b.subarray(0, 4).toString() !== 'RIFF' || b.subarray(8, 12).toString() !== 'WEBP') return null;
  let at = 12,
    frames = 0,
    animated = false,
    loop = null;
  const durations = [];
  while (at + 8 <= b.length) {
    const type = b.subarray(at, at + 4).toString(),
      size = b.readUInt32LE(at + 4);
    if (type === 'VP8X') animated = (b[at + 8] & 2) !== 0;
    if (type === 'ANIM') loop = b.readUInt16LE(at + 8 + 4);
    if (type === 'ANMF') {
      frames++;
      durations.push(b.readUIntLE(at + 8 + 12, 3));
    }
    at += 8 + size + (size % 2);
  }
  return { animated, frames, durations, loop };
}

/** An APNG: its frames (acTL) and plays (0: forever), its fcTL delays (ms), whether its sequence numbers run 0, 1, 2…
 *  over fcTL and fdAT and every chunk's CRC is right; null when it is no PNG. */
export function parseApng(b) {
  if (b.readUInt32BE(0) !== 0x89504e47) return null;
  let at = 8,
    frames = 0,
    plays = null,
    seqOk = true,
    crcOk = true,
    seq = 0;
  const durations = [];
  while (at + 12 <= b.length) {
    const size = b.readUInt32BE(at),
      type = b.subarray(at + 4, at + 8).toString(),
      data = b.subarray(at + 8, at + 8 + size);
    crcOk &&= b.readUInt32BE(at + 8 + size) === crc32(b.subarray(at + 4, at + 8 + size));
    if (type === 'acTL') [frames, plays] = [data.readUInt32BE(0), data.readUInt32BE(4)];
    if (type === 'fcTL' || type === 'fdAT') seqOk &&= data.readUInt32BE(0) === seq++;
    if (type === 'fcTL') durations.push((1000 * data.readUInt16BE(20)) / (data.readUInt16BE(22) || 100));
    at += 12 + size;
  }
  return { frames, plays, durations, seqOk, crcOk };
}

/** The file decoded by the browser of `frame` (a Playwright page or frame of a secure context): its frames, their
 *  durations (ms), how many differ from the one before, whether the track is animated and loops forever. */
export const decodeFrames = (frame, bytes, type) =>
  frame.evaluate(
    async ({ data, type }) => {
      const d = new ImageDecoder({ data: new Uint8Array(data), type });
      await d.tracks.ready;
      await d.completed;
      const t = d.tracks.selectedTrack;
      const durations = [];
      let changes = 0,
        before = null;
      for (let i = 0; i < t.frameCount; i++) {
        const { image } = await d.decode({ frameIndex: i });
        const c = new OffscreenCanvas(image.displayWidth, image.displayHeight);
        c.getContext('2d').drawImage(image, 0, 0);
        const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        if (before && px.some((v, k) => v !== before[k])) changes++;
        before = px;
        durations.push(image.duration / 1000);
        image.close();
      }
      d.close();
      return {
        frames: t.frameCount,
        animated: t.animated,
        forever: t.repetitionCount === Infinity,
        durations,
        changes,
      };
    },
    { data: [...bytes], type },
  );
