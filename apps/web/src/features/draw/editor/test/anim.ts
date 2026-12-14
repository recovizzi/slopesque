// Test helpers of the animation: animated documents, bitmaps that only count their closing, a decoder without a
// worker, hand-built still WebP and PNG files (a VP8L header, an IDAT of two bytes: enough for the muxers' containers).
import { addFrame, crc32, emptyDocument, FULL_PROFILE, type DrawDocument, type Id } from '@slopesque/draw';
import { storeOf } from './docs';
import type { DecodedInfo, FrameDecoder } from '../anim/decode';

/** An animation from scratch (square, 800 × 800) of `n` blank frames of 100 ms and its « Animation » layer. */
export function animatedDoc(n: number): DrawDocument {
  let d = emptyDocument({ format: 'square', background: null, animated: true }, FULL_PROFILE);
  for (let i = 1; i < n; i++) {
    const r = addFrame(d, d.timeline!.frames[i - 1]!.id, FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    d = r.doc;
  }
  return d;
}

export interface FakeBitmap extends ImageBitmap {
  closed: boolean;
  index: number;
}

export function fakeBitmap(index: number, w = 4, h = 3): FakeBitmap {
  return {
    index,
    width: w,
    height: h,
    closed: false,
    close() {
      this.closed = true;
    },
  };
}

/** A decoder of one animation (`info`), recording what it is asked; `fail`: it can't decode. */
export function fakeDecoder(info: DecodedInfo, fail = false) {
  const asked: { indices: readonly number[]; size: { w: number; h: number } }[] = [];
  const made: FakeBitmap[] = [];
  const decoder: FrameDecoder = {
    probe: () => Promise.resolve(info),
    frames: (_blob, _type, size, indices) => {
      asked.push({ indices, size });
      if (fail) return Promise.reject(new Error('broken'));
      const frames = new Map(
        indices.map(i => {
          const b = fakeBitmap(i, size.w, size.h);
          made.push(b);
          return [i, b];
        }),
      );
      return Promise.resolve({ info, frames });
    },
  };
  return { decoder, asked, made };
}

const ascii = (s: string) => [...s].map(c => c.charCodeAt(0));
const le = (n: number, size: number) => Array.from({ length: size }, (_, i) => Math.floor(n / 2 ** (8 * i)) & 255);

/** A still WebP of w × h: a VP8L chunk of a header and two bytes. */
export function stillWebp(w: number, h: number): Uint8Array<ArrayBuffer> {
  const vp8l = [0x2f, ...le((w - 1) | ((h - 1) << 14), 4), 0xbb, 0xcc];
  const body = [...ascii('VP8L'), ...le(vp8l.length, 4), ...vp8l, 0];
  return new Uint8Array([...ascii('RIFF'), ...le(4 + body.length, 4), ...ascii('WEBP'), ...body]);
}

const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const pngChunk = (tag: string, data: number[]) => [
  ...be32(data.length),
  ...ascii(tag),
  ...data,
  ...be32(crc32(new Uint8Array([...ascii(tag), ...data]))),
];

/** A still PNG of w × h (RGBA 8 bits): IHDR, one IDAT of two bytes (never inflated by the muxer), IEND. */
export function stillPng(w: number, h: number): Uint8Array<ArrayBuffer> {
  return new Uint8Array([
    ...[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    ...pngChunk('IHDR', [...be32(w), ...be32(h), 8, 6, 0, 0, 0]),
    ...pngChunk('IDAT', [0xaa, 0xbb]),
    ...pngChunk('IEND', []),
  ]);
}

/** The chunks of a RIFF file: their tags and payloads, in order. */
export function riffChunks(b: Uint8Array): { tag: string; data: Uint8Array }[] {
  const out: { tag: string; data: Uint8Array }[] = [];
  for (let o = 12; o + 8 <= b.length;) {
    const tag = String.fromCharCode(...b.subarray(o, o + 4));
    const size = b[o + 4]! | (b[o + 5]! << 8) | (b[o + 6]! << 16) | (b[o + 7]! << 24);
    out.push({ tag, data: b.subarray(o + 8, o + 8 + size) });
    o += 8 + size + (size & 1);
  }
  return out;
}

/** The strip's helpers: an animation of n frames, its frame ids, its animated layer, and a store on it. */
export const animated = animatedDoc;
export const frameIds = (doc: DrawDocument): Id[] => (doc.timeline?.frames ?? []).map(f => f.id);
export const framesLayer = (doc: DrawDocument): Id => doc.layers.find(l => l.kind === 'frames')!.id;
export const animStore = (n: number) => storeOf(animatedDoc(n));

/** The evolution window by its title: « Ajouter des images », or « Faire évoluer » when no frame is added. */
export const EVOLVE_WINDOW = /^(Ajouter des images|Faire évoluer)$/;
