// The frames' source pictures of one editor (design.md § 9 « En mémoire », add-draw-app 4.6): an animated layer's
// imported file decoded at the layer's size — only the pictures its cells show —, kept as ImageBitmaps while the
// project is open, every one closed when it closes (`close`, at the editor's unmount). A browser that can't decode
// the file keeps its first picture for every frame.
import type { BlobId, FramesLayer } from '@slopesque/draw';
import { DecodeError, workerDecoder, type FrameDecoder } from './decode';

interface Entry {
  frames: Map<number, ImageBitmap>;
  /** Decoding failed: the first picture stands for all. */
  fallback: boolean;
  /** The decoding under way (the next one waits for it). */
  busy: Promise<void>;
}

/** The pictures of the file an animated layer's cells show (their indices, each once, in order). */
export function sourceIndices(layer: FramesLayer): number[] {
  const set = new Set<number>();
  for (const c of Object.values(layer.cells)) if (c.base.from === 'source') set.add(c.base.index);
  return [...set].sort((a, b) => a - b);
}

/** The first picture of a file at `w` × `h` (a browser without ImageDecoder). */
const firstPicture = (blob: Blob, w: number, h: number) =>
  createImageBitmap(blob, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });

export class FrameSources {
  private readonly entries = new Map<string, Entry>();
  /** Bumped by `close`: what a decoding started before brings back is closed at once. */
  private generation = 0;

  constructor(private readonly decoder: FrameDecoder = workerDecoder) {}

  private static key = (asset: BlobId, w: number, h: number) => `${asset}@${w}x${h}`;

  /** A picture of the file at that size: the bitmap, or undefined while it is not decoded. */
  get(asset: BlobId, w: number, h: number, index: number): ImageBitmap | undefined {
    const e = this.entries.get(FrameSources.key(asset, w, h));
    if (!e) return undefined;
    return e.frames.get(index) ?? (e.fallback ? e.frames.get(0) : undefined);
  }

  /** Every picture of `indices` is there (or stood in for). */
  has(asset: BlobId, w: number, h: number, indices: readonly number[]): boolean {
    return indices.every(i => this.get(asset, w, h, i) !== undefined);
  }

  /** The pictures `indices` of `blob` (an image/gif, image/webp or image/png file) decoded at `w` × `h`. */
  load(asset: BlobId, blob: Blob, type: string, w: number, h: number, indices: readonly number[]): Promise<void> {
    const key = FrameSources.key(asset, w, h);
    let e = this.entries.get(key);
    if (!e) {
      e = { frames: new Map(), fallback: false, busy: Promise.resolve() };
      this.entries.set(key, e);
    }
    const entry = e;
    const gen = this.generation;
    const run = async () => {
      const missing = indices.filter(i => this.get(asset, w, h, i) === undefined);
      if (!missing.length || gen !== this.generation) return;
      try {
        const got = await this.decoder.frames(blob, type, { w, h }, missing);
        this.keep(entry, got.frames, gen);
      } catch (err) {
        if (!(err instanceof DecodeError)) throw err;
        entry.fallback = true;
        if (!entry.frames.has(0)) this.keep(entry, new Map([[0, await firstPicture(blob, w, h)]]), gen);
      }
    };
    entry.busy = entry.busy.then(run, run);
    return entry.busy;
  }

  private keep(e: Entry, frames: Map<number, ImageBitmap>, gen: number) {
    for (const [i, b] of frames) {
      if (gen !== this.generation || e.frames.has(i)) b.close();
      else e.frames.set(i, b);
    }
  }

  /** How many pictures are kept (a test, a measure). */
  get size() {
    let n = 0;
    for (const e of this.entries.values()) n += e.frames.size;
    return n;
  }

  /** Every bitmap closed: the project is closed (a remount decodes again). */
  close() {
    this.generation++;
    for (const e of this.entries.values()) for (const b of e.frames.values()) b.close();
    this.entries.clear();
  }
}
