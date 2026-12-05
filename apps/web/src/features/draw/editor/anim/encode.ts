// The animated outputs (design.md § 9 « Encoder », add-draw-app 4.10, 6.9): each frame rendered by the renderer,
// then either encoded as a still picture by the browser and the stills assembled by one of the model's muxers — a
// still WebP each into one animated WebP (what is sent: the server reads it as it is), a still PNG each into one APNG
// (a download only) —, or given as pixels to the GIF worker (gif.ts: a common palette from one frame in eight and the
// middle of each evolution, then every frame, dithered or not). Progress is a fraction from 0 to 1. A frame of 0 ms never happens: the timeline
// keeps its delays between its bounds. The weight of an animated WebP is estimated from a few frames.
import {
  muxAnimatedWebp,
  muxApng,
  readStillWebp,
  type Frame,
  type Id,
  type PngFrame,
  type WebpFrame,
} from '@slopesque/draw';
import type { GifWriter } from './gif';

/** How an animation's frames are rendered (the editor's renderer at the size asked; a test gives its own). */
export interface FrameRendering {
  frames: readonly Frame[];
  /** Frames the GIF's palette samples besides one in eight: the middle of each evolution (a colour passing by, lost
   *  otherwise — motion/model.ts `middleFrames`). */
  middles?: readonly Id[];
  /** The frame as a still picture: a WebP (quality 0.92) or a PNG. */
  picture(frame: Id, type: 'image/webp' | 'image/png'): Promise<Blob>;
  pixels(frame: Id): Promise<ImageData>;
}

/** The GIF's palette is computed on one frame in this many. */
export const GIF_SAMPLE_EVERY = 8;
/** Frames rendered to estimate an animated WebP's weight. */
export const ESTIMATE_FRAMES = 6;

const bytesOf = async (b: Blob) => new Uint8Array(await b.arrayBuffer());

/** The animated WebP of the frames (looping forever, a transparent background). */
export async function encodeWebp(r: FrameRendering, onProgress?: (done: number) => void): Promise<Blob> {
  const frames: WebpFrame[] = [];
  for (const [i, f] of r.frames.entries()) {
    frames.push({ webp: await bytesOf(await r.picture(f.id, 'image/webp')), ms: f.ms });
    onProgress?.((i + 1) / r.frames.length);
  }
  const first = readStillWebp(frames[0]!.webp);
  const bytes = muxAnimatedWebp(frames, { width: first.width, height: first.height, loop: 0, background: null });
  return new Blob([bytes.slice().buffer], { type: 'image/webp' });
}

/** The APNG of the frames (looping forever, its transparency whole: every frame a lossless PNG). */
export async function encodeApng(r: FrameRendering, onProgress?: (done: number) => void): Promise<Blob> {
  const frames: PngFrame[] = [];
  for (const [i, f] of r.frames.entries()) {
    frames.push({ png: await bytesOf(await r.picture(f.id, 'image/png')), ms: f.ms });
    onProgress?.((i + 1) / r.frames.length);
  }
  return new Blob([muxApng(frames, { loop: 0 }).slice().buffer], { type: 'image/png' }); // APNG is served as PNG
}

/** The frames whose pixels make the GIF's palette: one in eight, and the middles of the evolutions. */
export const gifSamples = (frames: readonly Frame[], middles: readonly Id[] = []) =>
  frames.filter((f, i) => i % GIF_SAMPLE_EVERY === 0 || middles.includes(f.id));

/** The GIF of the frames (`gif`: a writer of its own, closed at the end). */
export async function encodeGif(r: FrameRendering, gif: GifWriter, onProgress?: (done: number) => void): Promise<Blob> {
  const samples = gifSamples(r.frames, r.middles);
  const total = samples.length + r.frames.length;
  let done = 0;
  const step = () => onProgress?.(++done / total);
  try {
    for (const f of samples) {
      await gif.sample(await r.pixels(f.id));
      step();
    }
    for (const f of r.frames) {
      await gif.frame(await r.pixels(f.id), f.ms);
      step();
    }
    return new Blob([(await gif.finish()).slice().buffer], { type: 'image/gif' });
  } finally {
    gif.close();
  }
}

/** The animated WebP's weight in bytes, from up to `ESTIMATE_FRAMES` frames spread over the timeline: their mean
 *  picture times the frames, plus the container (RIFF, VP8X, ANIM; an ANMF header per frame). */
export async function estimateWebp(r: FrameRendering): Promise<number> {
  const n = r.frames.length;
  if (!n) return 0;
  const k = Math.min(n, ESTIMATE_FRAMES);
  const picked = Array.from({ length: k }, (_, i) => r.frames[Math.floor((i * n) / k)]!);
  let sum = 0;
  for (const f of picked)
    sum += readStillWebp(await bytesOf(await r.picture(f.id, 'image/webp'))).chunks.reduce(
      (t, c) => t + 8 + c.data.length + (c.data.length & 1),
      0,
    );
  return Math.round(12 + 18 + 14 + n * 24 + (sum / k) * n);
}
