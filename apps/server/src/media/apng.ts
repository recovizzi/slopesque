// An animated PNG read by the server (openspec: fix-apng, media-storage « PNG animé (APNG) »; design.md). sharp
// (libvips) reads only a PNG's default image, so the animation is read here: its chunks walked (acTL, then each
// frame's fcTL and its data — the default image's IDAT, or fdAT), every size, offset, sequence number and count
// checked before anything is allocated; each frame rebuilt as a PNG of its own (the file's IHDR at the frame's size,
// its palette and colour chunks, its data as IDAT) that sharp decodes to RGBA — every bit depth, palette and
// interlacing a PNG may have —; the frames composed on the canvas as the APNG specification says (dispose_op none,
// background, previous; blend_op source, over). A broken file throws: the caller refuses it as unreadable.
import { crc32 } from 'node:zlib';
import sharp from 'sharp';

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** The chunks a frame's own PNG keeps from the file: its palette, its transparency, its colour space. */
const KEPT = new Set(['PLTE', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'sBIT']);
const BACKGROUND = 1,
  PREVIOUS = 2;
const OVER = 1;

export interface ApngFrame {
  width: number;
  height: number;
  x: number;
  y: number;
  dispose: number;
  blend: number;
  /** Its compressed data (the bodies of its IDAT, or of its fdAT without their sequence number). */
  data: Buffer[];
  /** It is the default image (its fcTL came before the IDAT). */
  idat: boolean;
}
export interface Apng {
  width: number;
  height: number;
  /** How many times it plays (0: forever, as a WebP's loop). */
  loop: number;
  frames: ApngFrame[];
  /** Each frame's duration in ms (10 ms or less: 100 ms, as for a GIF). */
  delays: number[];
  /** The IHDR's body, and the chunks each frame's PNG keeps. */
  ihdr: Buffer;
  kept: Buffer[];
}

const broken = (why: string) => new Error(`APNG: ${why}`);

/** A frame's duration in ms: delay_num / delay_den seconds (a den of 0 means 100); 10 ms or less is 100 ms. */
export function apngDelay(num: number, den: number) {
  const ms = Math.round((num * 1000) / (den || 100));
  return ms <= 10 ? 100 : ms;
}

/** A frame's control chunk, checked against the canvas (`first`: it must cover it whole). */
function control(d: Buffer, width: number, height: number, first: boolean): Omit<ApngFrame, 'data' | 'idat'> {
  const f = {
    width: d.readUInt32BE(4),
    height: d.readUInt32BE(8),
    x: d.readUInt32BE(12),
    y: d.readUInt32BE(16),
    dispose: d[24]!,
    blend: d[25]!,
  };
  if (!f.width || !f.height || f.x + f.width > width || f.y + f.height > height) throw broken('frame off the canvas');
  if (first && (f.x || f.y || f.width !== width || f.height !== height)) throw broken('first frame not whole');
  if (f.dispose > PREVIOUS || f.blend > OVER) throw broken('unknown dispose or blend');
  // the first frame has nothing before it to go back to (the specification: as background)
  return { ...f, dispose: first && f.dispose === PREVIOUS ? BACKGROUND : f.dispose };
}

/** The animation's structure, checked (chunks whole and in order, sequence numbers, frames on the canvas, their
 *  count as acTL says and `maxFrames` at most); its data not decoded yet. */
export function readApng(body: Buffer, maxFrames: number): Apng {
  if (body.length < 8 || !body.subarray(0, 8).equals(SIGNATURE)) throw broken('no signature');
  let ihdr: Buffer | null = null,
    count = 0,
    loop = 0,
    seq = 0,
    idat: 'before' | 'in' | 'after' = 'before';
  const frames: ApngFrame[] = [],
    delays: number[] = [],
    kept: Buffer[] = [];
  for (let at = 8; at + 12 <= body.length;) {
    const length = body.readUInt32BE(at),
      type = body.toString('latin1', at + 4, at + 8),
      end = at + 12 + length;
    if (end > body.length) throw broken(`${type} cut short`);
    const d = body.subarray(at + 8, at + 8 + length);
    at = end;
    if (type === 'IEND') break;
    if (idat === 'in' && type !== 'IDAT') idat = 'after';
    if (type === 'IHDR') {
      if (ihdr || length !== 13 || frames.length || count) throw broken('IHDR');
      ihdr = d;
    } else if (!ihdr) throw broken('IHDR not first');
    else if (type === 'acTL') {
      if (count || idat !== 'before' || length !== 8) throw broken('acTL');
      count = d.readUInt32BE(0);
      loop = d.readUInt32BE(4);
      if (count < 1 || count > maxFrames) throw broken(`${count} frames`);
    } else if (type === 'fcTL') {
      if (!count || length !== 26 || d.readUInt32BE(0) !== seq++) throw broken('fcTL sequence');
      if (frames.length >= count) throw broken('more frames than acTL says');
      if (frames.at(-1)?.data.length === 0) throw broken('a frame without data');
      const f = control(d, ihdr.readUInt32BE(0), ihdr.readUInt32BE(4), frames.length === 0);
      frames.push({ ...f, data: [], idat: idat === 'before' });
      delays.push(apngDelay(d.readUInt16BE(20), d.readUInt16BE(22)));
    } else if (type === 'IDAT') {
      if (idat === 'after') throw broken('IDAT apart');
      idat = 'in';
      if (frames[0]?.idat) frames[0].data.push(d);
    } else if (type === 'fdAT') {
      const f = frames.at(-1);
      if (idat === 'before' || !f || f.idat || length < 5 || d.readUInt32BE(0) !== seq++) throw broken('fdAT sequence');
      f.data.push(d.subarray(4));
    } else if (idat === 'before' && KEPT.has(type)) kept.push(body.subarray(at - 12 - length, at));
  }
  if (!ihdr || !count || idat === 'before') throw broken('chunks missing');
  if (frames.length !== count || frames.some(f => !f.data.length)) throw broken('frames missing');
  return { width: ihdr.readUInt32BE(0), height: ihdr.readUInt32BE(4), loop, frames, delays, ihdr, kept };
}

function chunk(type: string, data: Buffer) {
  const b = Buffer.alloc(12 + data.length);
  b.writeUInt32BE(data.length, 0);
  b.write(type, 4, 'latin1');
  data.copy(b, 8);
  b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
  return b;
}

/** A frame's own pixels (RGBA, 8 bits), decoded by sharp from its own PNG. */
async function framePixels(a: Apng, f: ApngFrame, maxPixels: number) {
  const ihdr = Buffer.from(a.ihdr);
  ihdr.writeUInt32BE(f.width, 0);
  ihdr.writeUInt32BE(f.height, 4);
  const png = Buffer.concat([
    SIGNATURE,
    chunk('IHDR', ihdr),
    ...a.kept,
    ...f.data.map(d => chunk('IDAT', d)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  const { data, info } = await sharp(png, { limitInputPixels: maxPixels, failOn: 'error' })
    .toColourspace('srgb')
    .ensureAlpha()
    .raw({ depth: 'uchar' })
    .toBuffer({ resolveWithObject: true });
  if (info.width !== f.width || info.height !== f.height || info.channels !== 4) throw broken('frame unreadable');
  return data;
}

/** `src` (a frame's pixels) drawn on the canvas at the frame's place: replacing what is there, or over it. */
function draw(canvas: Buffer, width: number, f: ApngFrame, src: Buffer) {
  for (let row = 0; row < f.height; row++) {
    const from = row * f.width * 4,
      to = ((f.y + row) * width + f.x) * 4;
    if (f.blend !== OVER) {
      src.copy(canvas, to, from, from + f.width * 4);
      continue;
    }
    for (let i = from, j = to; i < from + f.width * 4; i += 4, j += 4) {
      const sa = src[i + 3]!;
      if (sa === 0) continue;
      if (sa === 255) {
        src.copy(canvas, j, i, i + 4);
        continue;
      }
      // straight (non-premultiplied) alpha, scaled by 255: a = sa + da (1 - sa), c = (sc sa + dc da (1 - sa)) / a
      const da = canvas[j + 3]! * (255 - sa),
        a = sa * 255 + da,
        half = a >> 1; // rounded, in integers
      for (let c = 0; c < 3; c++) canvas[j + c] = ((src[i + c]! * sa * 255 + canvas[j + c]! * da + half) / a) | 0;
      canvas[j + 3] = ((a + 127) / 255) | 0;
    }
  }
}

/** A frame's rectangle of the canvas: its pixels copied out, or `back` put in their place. */
function region(canvas: Buffer, width: number, f: ApngFrame, back?: Buffer) {
  const out = back ?? Buffer.alloc(f.width * f.height * 4);
  for (let row = 0; row < f.height; row++) {
    const at = ((f.y + row) * width + f.x) * 4;
    if (back) back.copy(canvas, at, row * f.width * 4, (row + 1) * f.width * 4);
    else canvas.copy(out, row * f.width * 4, at, at + f.width * 4);
  }
  return out;
}

/** Its first `n` frames as they are shown, RGBA, one under the other (`n` canvases high): refused past `maxPixels`
 *  (all of them together) before anything is allocated. */
export async function composeApng(a: Apng, n: number, maxPixels: number): Promise<Buffer> {
  const { width, height } = a,
    bytes = width * height * 4;
  if (width * height * n > maxPixels) throw broken('too many pixels');
  const out = Buffer.alloc(bytes * n),
    canvas = Buffer.alloc(bytes); // transparent black, as the specification starts
  for (let i = 0; i < n; i++) {
    const f = a.frames[i]!;
    const before = f.dispose === PREVIOUS ? region(canvas, width, f) : null;
    draw(canvas, width, f, await framePixels(a, f, maxPixels));
    canvas.copy(out, i * bytes);
    if (before) region(canvas, width, f, before);
    else if (f.dispose === BACKGROUND) region(canvas, width, f, Buffer.alloc(f.width * f.height * 4));
  }
  return out;
}
