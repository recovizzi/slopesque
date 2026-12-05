// The APNG muxer (spec draw-app « Télécharger », design.md § 9 « APNG »): still PNG pictures (the browser's `toBlob`)
// become the frames of one animated PNG, bytes in, bytes out, in pure JS. Our own, like the WebP one, rather than a
// library: the browser already compresses each frame (no zlib to carry: UPNG.js needs pako, ≈ 10 Ko + 45 Ko, and
// re-encodes every picture), the container is a few chunks, and it stays in the extension's CSP (no WebAssembly).
// The format (wiki.mozilla.org/APNG_Specification, w3.org/TR/png-3): the signature, `IHDR` (the first frame's), the
// first frame's colour chunks (`sRGB`, `gAMA`, `cHRM`, `iCCP`), `acTL` (the number of frames, 0 plays: forever), then
// per frame an `fcTL` (its sequence number, the whole canvas at 0,0, its delay as a fraction of a second — ms / 1000,
// or centiseconds past 65 s —, disposal NONE, blending SOURCE: each frame replaces every pixel, transparent ones
// included, so every frame shows whole) and its picture: the first frame's `IDAT` as they are (it is also the still
// image a viewer without APNG shows), the others' as `fdAT` (a sequence number, then the same compressed bytes);
// `IEND`. Every chunk ends with the CRC-32 of its type and data. Sequence numbers run 0, 1, 2… over `fcTL` and `fdAT`.
// Every frame must share the first one's size, bit depth, colour type and interlacing (a browser writes RGBA 8 bits).
// Malformed input throws an `ApngMuxError`.

export type ApngMuxErrorCode =
  | 'no-frames'
  | 'not-png'
  | 'truncated'
  | 'animated'
  | 'no-image'
  | 'paletted'
  | 'mismatch'
  | 'bad-duration'
  | 'bad-loop';

export class ApngMuxError extends Error {
  readonly code: ApngMuxErrorCode;
  constructor(code: ApngMuxErrorCode, message: string) {
    super(message);
    this.name = 'ApngMuxError';
    this.code = code;
  }
}

function fail(code: ApngMuxErrorCode, message: string): never {
  throw new ApngMuxError(code, message);
}

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
/** The chunks of the first frame kept before the animation: how its colours are read. */
const COLOUR_CHUNKS = new Set(['sRGB', 'gAMA', 'cHRM', 'iCCP']);

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

/** The CRC-32 of a PNG chunk (ISO 3309, as zlib's), over `bytes`. */
export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const u32 = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const tagAt = (b: Uint8Array, o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);

/** A still PNG read: its header's payload, its colour chunks, its compressed picture (the `IDAT` payloads). */
export interface StillPng {
  width: number;
  height: number;
  /** `IHDR`'s 13 bytes. */
  header: Uint8Array;
  colour: { tag: string; data: Uint8Array }[];
  idat: Uint8Array[];
}

/** A still PNG (a paletted one is refused: its palette would have to be the same in every frame). */
export function readStillPng(bytes: Uint8Array): StillPng {
  if (bytes.length < 8 || SIGNATURE.some((v, i) => bytes[i] !== v)) fail('not-png', 'no PNG signature');
  let header: Uint8Array | null = null;
  const colour: StillPng['colour'] = [];
  const idat: Uint8Array[] = [];
  for (let o = 8; ;) {
    if (o + 12 > bytes.length) fail('truncated', 'a chunk past the end of the file');
    const size = u32(bytes, o);
    const tag = tagAt(bytes, o + 4);
    if (o + 12 + size > bytes.length) fail('truncated', `chunk ${tag} past the end of the file`);
    const data = bytes.subarray(o + 8, o + 8 + size);
    if (tag === 'IEND') break;
    if (tag === 'acTL' || tag === 'fcTL' || tag === 'fdAT') fail('animated', 'already an animation');
    if (tag === 'IHDR') header = data;
    else if (tag === 'IDAT') idat.push(data);
    else if (COLOUR_CHUNKS.has(tag) && !idat.length) colour.push({ tag, data });
    o += 12 + size;
  }
  if (!header || header.length !== 13) fail('no-image', 'no IHDR');
  if (!idat.length) fail('no-image', 'no IDAT');
  if (header[9] === 3) fail('paletted', 'a paletted PNG');
  return { width: u32(header, 0), height: u32(header, 4), header, colour, idat };
}

/** One frame: a still PNG and how long it shows (ms). */
export interface PngFrame {
  png: Uint8Array;
  ms: number;
}

/** A frame's delay as `[numerator, denominator]` of a second: ms / 1000, centiseconds / 100 past 65 535 ms. */
export function apngDelay(ms: number): [number, number] {
  const n = Math.round(ms);
  if (n >= 0 && n <= 0xffff) return [n, 1000];
  const cs = Math.round(ms / 10);
  if (n > 0 && cs <= 0xffff) return [cs, 100];
  return fail('bad-duration', `a duration of 0 to 655 350 ms, not ${ms}`);
}

/** Writes big-endian numbers and chunks (their length, type, data, CRC) into one buffer. */
class Writer {
  readonly bytes: Uint8Array;
  private o = 0;
  constructor(length: number) {
    this.bytes = new Uint8Array(length);
  }
  raw(d: ArrayLike<number>) {
    this.bytes.set(d, this.o);
    this.o += d.length;
  }
  n32(v: number) {
    this.raw([(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff]);
  }
  /** A chunk: `parts` are its data, one after the other. */
  chunk(tag: string, ...parts: Uint8Array[]) {
    this.n32(parts.reduce((t, p) => t + p.length, 0));
    const start = this.o;
    this.raw([...tag].map(c => c.charCodeAt(0)));
    for (const p of parts) this.raw(p);
    this.n32(crc32(this.bytes.subarray(start, this.o)));
  }
}

const be = (...fields: [number, 1 | 2 | 4][]) => {
  const out = new Uint8Array(fields.reduce((t, [, s]) => t + s, 0));
  let o = 0;
  for (const [v, s] of fields) for (let i = s - 1; i >= 0; i--) out[o++] = (v >>> (8 * i)) & 0xff;
  return out;
};

/** The APNG of these frames, playing `loop` times (0: forever) — see the head of this file. */
export function muxApng(frames: readonly PngFrame[], o: { loop: number }): Uint8Array {
  if (!frames.length) fail('no-frames', 'no frame');
  if (!Number.isInteger(o.loop) || o.loop < 0 || o.loop > 0x7fffffff) fail('bad-loop', 'a loop count of 0 or more');
  const read = frames.map(f => ({ ...readStillPng(f.png), delay: apngDelay(f.ms) }));
  const first = read[0]!;
  read.forEach((f, i) => {
    if (f.header.some((v, k) => v !== first.header[k])) fail('mismatch', `frame ${i}: not the first frame's IHDR`);
  });
  const chunk = (n: number) => 12 + n;
  const total =
    SIGNATURE.length +
    chunk(13) +
    first.colour.reduce((t, c) => t + chunk(c.data.length), 0) +
    chunk(8) +
    read.reduce((t, f, i) => t + chunk(26) + f.idat.reduce((s, d) => s + chunk(d.length + (i ? 4 : 0)), 0), 0) +
    chunk(0);
  const w = new Writer(total);
  w.raw(SIGNATURE);
  w.chunk('IHDR', first.header);
  for (const c of first.colour) w.chunk(c.tag, c.data);
  w.chunk('acTL', be([read.length, 4], [o.loop, 4]));
  let seq = 0;
  read.forEach((f, i) => {
    const [num, den] = f.delay;
    // sequence, size, offset 0,0, delay, disposal NONE (0), blending SOURCE (0)
    w.chunk('fcTL', be([seq++, 4], [f.width, 4], [f.height, 4], [0, 4], [0, 4], [num, 2], [den, 2], [0, 1], [0, 1]));
    for (const d of f.idat) {
      if (i === 0) w.chunk('IDAT', d);
      else w.chunk('fdAT', be([seq++, 4]), d);
    }
  });
  w.chunk('IEND');
  return w.bytes;
}
