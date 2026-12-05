// The animated WebP muxer (design.md § 9, animation.md § 1.3): still WebP pictures (the browser's `convertToBlob`)
// become the frames of one animated WebP, bytes in, bytes out, in pure JS (no WebAssembly: the extension's CSP). The
// RIFF container (developers.google.com/speed/webp/docs/riff_container): `RIFF` size `WEBP`, then `VP8X` (the
// animation flag, the alpha flag when a frame has alpha, the canvas size − 1 on 24 bits), `ANIM` (the background as
// B G R A, the loop count, 0: forever), one `ANMF` per frame (offset 0, its size − 1, its duration in ms on 24 bits, no
// blending, no disposal: every frame is the whole picture) holding the still picture's `ALPH` and `VP8 ` / `VP8L`
// chunks as they are. A chunk of odd size is followed by a padding byte. Malformed input throws a `WebpMuxError`.
import type { Rgba } from '../types.js';

export type WebpMuxErrorCode =
  | 'no-frames'
  | 'not-webp'
  | 'truncated'
  | 'animated'
  | 'no-image'
  | 'bad-bitstream'
  | 'too-large'
  | 'bad-size'
  | 'bad-duration'
  | 'bad-loop'
  | 'bad-background';

export class WebpMuxError extends Error {
  readonly code: WebpMuxErrorCode;
  constructor(code: WebpMuxErrorCode, message: string) {
    super(message);
    this.name = 'WebpMuxError';
    this.code = code;
  }
}

function fail(code: WebpMuxErrorCode, message: string): never {
  throw new WebpMuxError(code, message);
}

const fourcc = (b: Uint8Array, o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
const u16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);
const u32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

/** A still WebP read: its picture's size, whether it has alpha, and the chunks an `ANMF` carries (payloads). */
export interface StillWebp {
  width: number;
  height: number;
  alpha: boolean;
  /** `ALPH` (lossy with alpha only), then `VP8 ` or `VP8L`. */
  chunks: { tag: 'ALPH' | 'VP8 ' | 'VP8L'; data: Uint8Array }[];
}

/** The size of a VP8 key frame, or of a VP8L picture (with its alpha hint). */
function bitstreamSize(tag: 'VP8 ' | 'VP8L', d: Uint8Array) {
  if (tag === 'VP8 ') {
    if (d.length < 10 || d[0] & 1 || d[3] !== 0x9d || d[4] !== 0x01 || d[5] !== 0x2a)
      fail('bad-bitstream', 'VP8: not a key frame');
    return { width: u16(d, 6) & 0x3fff, height: u16(d, 8) & 0x3fff, alpha: false };
  }
  if (d.length < 5 || d[0] !== 0x2f) fail('bad-bitstream', 'VP8L: no signature');
  const bits = u32(d, 1);
  if (bits >>> 29 !== 0) fail('bad-bitstream', 'VP8L: unknown version');
  return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1, alpha: ((bits >>> 28) & 1) === 1 };
}

/** A still WebP (simple lossy, simple lossless, or extended with `VP8X` and `ALPH`); other chunks (ICCP, EXIF, XMP,
 *  unknown) are left out. */
export function readStillWebp(bytes: Uint8Array): StillWebp {
  if (bytes.length < 12 || fourcc(bytes, 0) !== 'RIFF' || fourcc(bytes, 8) !== 'WEBP')
    fail('not-webp', 'not a RIFF WEBP file');
  const end = 8 + u32(bytes, 4);
  if (end > bytes.length || end < 12) fail('truncated', 'RIFF size past the end of the file');
  let alph: Uint8Array | null = null;
  let image: { tag: 'VP8 ' | 'VP8L'; data: Uint8Array } | null = null;
  for (let o = 12; o < end;) {
    if (o + 8 > end) fail('truncated', 'a chunk header past the RIFF end');
    const tag = fourcc(bytes, o);
    const size = u32(bytes, o + 4);
    if (o + 8 + size > end) fail('truncated', `chunk ${tag} past the RIFF end`);
    const data = bytes.subarray(o + 8, o + 8 + size);
    if (tag === 'ANIM' || tag === 'ANMF' || (tag === 'VP8X' && size >= 1 && data[0] & 0x02))
      fail('animated', 'already an animation');
    if (tag === 'ALPH') alph = data;
    if ((tag === 'VP8 ' || tag === 'VP8L') && !image) image = { tag, data };
    o += 8 + size + (size & 1);
  }
  if (!image) fail('no-image', 'no VP8 or VP8L chunk');
  const size = bitstreamSize(image.tag, image.data);
  if (!size.width || !size.height) fail('bad-bitstream', 'a picture of no size');
  const withAlph = image.tag === 'VP8 ' && alph !== null;
  return {
    width: size.width,
    height: size.height,
    alpha: withAlph || size.alpha,
    chunks: withAlph ? [{ tag: 'ALPH', data: alph! }, image] : [image],
  };
}

/** One frame: a still WebP and how long it shows (ms). */
export interface WebpFrame {
  webp: Uint8Array;
  ms: number;
}

export interface MuxOptions {
  /** The canvas; every frame fits in it, drawn at its top left corner. */
  width: number;
  height: number;
  /** How many times it plays (0: forever). */
  loop: number;
  /** The background a player may show (null: transparent black). */
  background: Rgba | null;
}

const MAX_24 = 0xffffff;
const chunkLength = (n: number) => 8 + n + (n & 1);

/** Writes little-endian numbers and chunks into one buffer. */
class Writer {
  readonly bytes: Uint8Array;
  private o = 0;
  constructor(length: number) {
    this.bytes = new Uint8Array(length);
  }
  tag(s: string) {
    for (let i = 0; i < 4; i++) this.bytes[this.o++] = s.charCodeAt(i);
  }
  n(v: number, size: 1 | 2 | 3 | 4) {
    for (let i = 0; i < size; i++) this.bytes[this.o++] = Math.floor(v / 2 ** (8 * i)) & 0xff;
  }
  /** A chunk header; its payload must follow, then `pad`. */
  head(tag: string, size: number) {
    this.tag(tag);
    this.n(size, 4);
  }
  data(d: Uint8Array) {
    this.bytes.set(d, this.o);
    this.o += d.length;
  }
  pad(size: number) {
    if (size & 1) this.bytes[this.o++] = 0;
  }
}

/** The animated WebP of these frames (see the head of this file). */
export function muxAnimatedWebp(frames: readonly WebpFrame[], o: MuxOptions): Uint8Array {
  if (!frames.length) fail('no-frames', 'no frame');
  const { width, height, loop } = o;
  if (![width, height].every(n => Number.isInteger(n) && n >= 1 && n <= MAX_24 + 1))
    fail('bad-size', 'the canvas must be 1 to 16777216 px a side');
  if (!Number.isInteger(loop) || loop < 0 || loop > 0xffff) fail('bad-loop', 'the loop count is 0 to 65535');
  const bg = o.background === null ? '#00000000' : o.background;
  if (!/^#[0-9a-f]{8}$/i.test(bg)) fail('bad-background', 'the background is #rrggbbaa');
  const [r, g, b, a] = [1, 3, 5, 7].map(i => parseInt(bg.slice(i, i + 2), 16));
  const read = frames.map((f, i) => {
    const ms = Math.round(f.ms);
    if (!(ms >= 0 && ms <= MAX_24)) fail('bad-duration', `frame ${i}: a duration of 0 to 16777215 ms`);
    const still = readStillWebp(f.webp);
    if (still.width > width || still.height > height) fail('too-large', `frame ${i}: larger than the canvas`);
    const size = 16 + still.chunks.reduce((t, c) => t + chunkLength(c.data.length), 0);
    return { ...still, ms, size };
  });
  const total = 12 + chunkLength(10) + chunkLength(6) + read.reduce((t, f) => t + chunkLength(f.size), 0);
  const w = new Writer(total);
  w.tag('RIFF');
  w.n(total - 8, 4);
  w.tag('WEBP');
  w.head('VP8X', 10);
  w.n(0x02 | (read.some(f => f.alpha) ? 0x10 : 0), 1);
  w.n(0, 3);
  w.n(width - 1, 3);
  w.n(height - 1, 3);
  w.head('ANIM', 6);
  w.data(new Uint8Array([b, g, r, a]));
  w.n(loop, 2);
  for (const f of read) {
    w.head('ANMF', f.size);
    w.n(0, 3);
    w.n(0, 3);
    w.n(f.width - 1, 3);
    w.n(f.height - 1, 3);
    w.n(f.ms, 3);
    w.n(0x02, 1); // reserved 000000, blending 1 (do not blend), disposal 0 (none)
    for (const c of f.chunks) {
      w.head(c.tag, c.data.length);
      w.data(c.data);
      w.pad(c.data.length);
    }
  }
  return w.bytes;
}
