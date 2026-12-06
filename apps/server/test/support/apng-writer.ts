// A minimal APNG writer for the tests (openspec: fix-apng): RGBA frames, 8 or 16 bits, each frame's place, duration,
// dispose_op and blend_op; the default image part of the animation or hidden before it; its chunks handed to `tweak`
// before they are written (a broken file made on purpose). Written by the APNG specification, independent of the
// server's reader; its output checked once against Chromium's decoder (fix-apng, design.md).
import { crc32, deflateSync } from 'node:zlib';

export interface WrittenFrame {
  width: number;
  height: number;
  /** RGBA, 8 bits a sample, `width × height`. */
  rgba: Buffer;
  x?: number;
  y?: number;
  /** delay_num / delay_den seconds (default 1 / 10). */
  delay?: [num: number, den: number];
  /** 0 none, 1 background, 2 previous. */
  dispose?: number;
  /** 0 source, 1 over. */
  blend?: number;
}
export interface Chunk {
  type: string;
  data: Buffer;
}

/** A frame of `width × height` filled with one colour. */
export const plain = (width: number, height: number, rgba: [number, number, number, number]) => ({
  width,
  height,
  rgba: Buffer.from(Array.from({ length: width * height }, () => rgba).flat()),
});

/** A frame's compressed rows (filter 0), 8 or 16 bits a sample (16: each byte twice). */
function rows(f: { width: number; height: number; rgba: Buffer }, depth: 8 | 16) {
  const k = depth / 8,
    line = f.width * 4 * k + 1,
    out = Buffer.alloc(line * f.height);
  for (let y = 0; y < f.height; y++)
    for (let i = 0; i < f.width * 4; i++)
      out.fill(f.rgba[y * f.width * 4 + i]!, y * line + 1 + i * k, y * line + 1 + (i + 1) * k);
  return deflateSync(out);
}

function u32(...values: number[]) {
  const b = Buffer.alloc(values.length * 4);
  values.forEach((v, i) => b.writeUInt32BE(v, i * 4));
  return b;
}

/** The file's bytes from its chunks. */
export function pngOf(chunks: Chunk[]) {
  const out = [Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])];
  for (const c of chunks) {
    const b = Buffer.alloc(12 + c.data.length);
    b.writeUInt32BE(c.data.length, 0);
    b.write(c.type, 4, 'latin1');
    c.data.copy(b, 8);
    b.writeUInt32BE(crc32(b.subarray(4, 8 + c.data.length)), 8 + c.data.length);
    out.push(b);
  }
  return Buffer.concat(out);
}

/** An APNG of these frames on a `width × height` canvas (`hidden`: a default image outside the animation). */
export function writeApng(
  o: { width: number; height: number; frames: WrittenFrame[]; loop?: number; depth?: 8 | 16; hidden?: WrittenFrame },
  tweak: (chunks: Chunk[]) => void = () => {},
) {
  const depth = o.depth ?? 8;
  const ihdr = Buffer.concat([u32(o.width, o.height), Buffer.from([depth, 6, 0, 0, 0])]);
  const chunks: Chunk[] = [
    { type: 'IHDR', data: ihdr },
    { type: 'acTL', data: u32(o.frames.length, o.loop ?? 0) },
  ];
  if (o.hidden) chunks.push({ type: 'IDAT', data: rows(o.hidden, depth) });
  let seq = 0;
  o.frames.forEach((f, i) => {
    const fc = Buffer.alloc(26);
    u32(seq++, f.width, f.height, f.x ?? 0, f.y ?? 0).copy(fc);
    fc.writeUInt16BE(f.delay?.[0] ?? 1, 20);
    fc.writeUInt16BE(f.delay?.[1] ?? 10, 22);
    fc[24] = f.dispose ?? 0;
    fc[25] = f.blend ?? 0;
    chunks.push({ type: 'fcTL', data: fc });
    const z = rows(f, depth);
    if (i === 0 && !o.hidden) chunks.push({ type: 'IDAT', data: z });
    else chunks.push({ type: 'fdAT', data: Buffer.concat([u32(seq++), z]) });
  });
  chunks.push({ type: 'IEND', data: Buffer.alloc(0) });
  tweak(chunks);
  return pngOf(chunks);
}

/** The tests' animation on an 8 × 6 canvas: red; a half-transparent blue rectangle over it (put back after: previous);
 *  a green corner (cleared after: background); a transparent frame over what is left. `hidden`: a yellow default
 *  image before it, outside the animation. Its durations: SCENE_DELAYS. */
export function scene(o: { depth?: 8 | 16; hidden?: boolean } = {}, tweak?: (chunks: Chunk[]) => void) {
  const frames: WrittenFrame[] = [
    plain(8, 6, [255, 0, 0, 255]),
    { ...plain(4, 3, [0, 0, 255, 128]), x: 2, y: 2, blend: 1, dispose: 2, delay: [5, 1000] },
    { ...plain(2, 2, [0, 255, 0, 255]), x: 6, y: 4, dispose: 1, delay: [30, 0] },
    { ...plain(8, 6, [0, 0, 0, 0]), blend: 1, delay: [1, 5] },
  ];
  const hidden = o.hidden ? plain(8, 6, [255, 255, 0, 255]) : undefined;
  return writeApng({ width: 8, height: 6, depth: o.depth, frames, ...(hidden ? { hidden } : {}) }, tweak);
}
/** 1/10 s; 5 ms (100 ms, as a GIF's); 30/100 s (a den of 0); 1/5 s. */
export const SCENE_DELAYS = [100, 100, 300, 200];
/** What each page shows at a few places, (x, y) → RGBA. */
export const SCENE_PAGES: [x: number, y: number, rgba: number[]][][] = [
  [
    [0, 0, [255, 0, 0, 255]],
    [3, 3, [255, 0, 0, 255]],
    [7, 5, [255, 0, 0, 255]],
  ],
  [
    [0, 0, [255, 0, 0, 255]],
    [3, 3, [127, 0, 128, 255]],
    [7, 5, [255, 0, 0, 255]],
  ],
  [
    [0, 0, [255, 0, 0, 255]],
    [3, 3, [255, 0, 0, 255]],
    [7, 5, [0, 255, 0, 255]],
  ],
  [
    [0, 0, [255, 0, 0, 255]],
    [3, 3, [255, 0, 0, 255]],
    [7, 5, [0, 0, 0, 0]],
    [5, 3, [255, 0, 0, 255]],
  ],
];
