// The book's pictures on the GPU (spec § 4.10, T-090…T-093): decoded off the main thread (`createImageBitmap`,
// flipped for WebGL), kept decoded in memory (the small ones always, the full ones while the plan wants them), sent to
// the GPU one per frame (no stutter), released when the plan drops them. After a lost context, the kept pictures are
// sent again as they are needed. A picture changed at its source (a page edited in the studio), or one the plan wants
// smaller now, stays shown until its replacement is on the GPU: never a placeholder in between.
import { Texture, type WebGLRenderer } from 'three';
import type { BookSource, Picture, PictureSize } from '../book/source.js';
import { gpuBytes } from '../textures/lod.js';
import type { Level, TextureKey } from '../textures/keys.js';
import { pictureSettings } from './materials.js';

interface OnGpu {
  level: Level;
  texture: Texture;
  bytes: number;
}

/** The decoded pictures of a texture, by level (`null`: decoded, but the source had none). */
type Kept = Partial<Record<Level, ImageBitmap | null>>;

interface Send {
  key: TextureKey;
  level: Level;
  bitmap: ImageBitmap;
}

/** A picture decoded, at `size` when given (smaller than its own: the budget's share, `fullScale` of lod.ts). */
async function decode(p: Picture, size: PictureSize | null): Promise<ImageBitmap> {
  const resize = size ? { resizeWidth: size.w, resizeHeight: size.h, resizeQuality: 'high' as const } : {};
  return createImageBitmap(p, {
    imageOrientation: 'flipY',
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
    ...resize,
  });
}

export class TextureStore {
  private readonly kept = new Map<TextureKey, Kept>();
  private readonly loading = new Map<string, Promise<void>>();
  private readonly gpu = new Map<TextureKey, OnGpu>();
  private plan = new Map<TextureKey, Level>();
  /** The textures on the GPU whose source changed: replaced by the first new picture decoded. */
  private readonly stale = new Set<TextureKey>();
  /** Each texture's changes at its source: a picture decoded for an older one is not kept. */
  private readonly changes = new Map<TextureKey, number>();
  private disposed = false;
  /** Bumped when a texture changes (the materials read them again). */
  version = 0;

  constructor(
    private readonly source: BookSource,
    private readonly anisotropy: () => number,
    private readonly changed: () => void,
    /** The size each picture is decoded at (none: its own). */
    private readonly sizeOf: (key: TextureKey, level: Level) => PictureSize | null = () => null,
  ) {}

  /** The pictures the plan wants, decoded as soon as can be (the shown spread first: the plan's order). */
  setPlan(plan: Map<TextureKey, Level>): void {
    this.plan = plan;
    for (const [key, level] of plan) {
      void this.fetch(key, 'low');
      if (level === 'full') void this.fetch(key, 'full');
    }
    // pictures no longer wanted: off the GPU; a full one wanted small stays until the small one replaces it
    for (const [key, on] of this.gpu)
      if (!plan.has(key)) {
        on.texture.dispose();
        this.gpu.delete(key);
        this.stale.delete(key);
        this.version++;
      } else if (on.level === 'full' && plan.get(key) === 'low') this.stale.add(key);
    for (const [key, k] of this.kept)
      if ('full' in k && plan.get(key) !== 'full') {
        k.full?.close();
        delete k.full;
      }
    this.changed();
  }

  /** Whether these textures are decoded in their small definition at least (the arrival waits for them). */
  ready(keys: TextureKey[]): boolean {
    return keys.every(k => {
      const kept = this.kept.get(k);
      return !!kept && ('low' in kept || 'full' in kept);
    });
  }

  private fetch(key: TextureKey, level: Level): Promise<void> {
    const k = `${key}@${level}`;
    if (this.kept.get(key)?.[level] !== undefined) return Promise.resolve();
    const was = this.loading.get(k);
    if (was) return was;
    const change = this.changes.get(key) ?? 0;
    const job = this.source
      .load(key, level)
      .then(async p => (p ? decode(p, this.sizeOf(key, level)) : null))
      .catch(() => null)
      .then(bitmap => {
        this.loading.delete(k);
        if (this.disposed) return bitmap?.close();
        if ((this.changes.get(key) ?? 0) !== change) {
          bitmap?.close();
          if (this.plan.has(key)) void this.fetch(key, level);
          return;
        }
        if (level === 'full' && this.plan.get(key) !== 'full') return bitmap?.close();
        this.kept.set(key, { ...this.kept.get(key), [level]: bitmap });
        this.changed();
      });
    this.loading.set(k, job);
    return job;
  }

  /** The next picture to send to the GPU: the best one the plan wants and memory has, in the plan's order. */
  private next(): Send | null {
    for (const [key, level] of this.plan) {
      const on = this.gpu.get(key);
      const kept = this.kept.get(key);
      const full = level === 'full' ? kept?.full : undefined;
      const low = kept?.low;
      const stale = this.stale.has(key);
      if (full && (on?.level !== 'full' || stale)) return { key, level: 'full', bitmap: full };
      if ((!on || stale) && low) return { key, level: 'low', bitmap: low };
    }
    return null;
  }

  /** One picture sent to the GPU (the best one the plan wants and memory has); true when one was. */
  upload(renderer: Pick<WebGLRenderer, 'initTexture'>): boolean {
    const best = this.next();
    if (!best) return false;
    const texture = pictureSettings(new Texture(best.bitmap), this.anisotropy());
    renderer.initTexture(texture);
    this.gpu.get(best.key)?.texture.dispose();
    this.stale.delete(best.key);
    this.gpu.set(best.key, { level: best.level, texture, bytes: gpuBytes(best.bitmap.width, best.bitmap.height) });
    this.version++;
    return true;
  }

  /** Something left to send, or being decoded. */
  pending(): boolean {
    return this.next() !== null || this.loading.size > 0;
  }

  /** The texture to draw with, or null (a placeholder is drawn). */
  get(key: TextureKey): Texture | null {
    return this.gpu.get(key)?.texture ?? null;
  }

  /** The GPU memory the textures take (estimated: pixels × 4 bytes × 4/3 for the mipmaps). */
  bytes(): number {
    let n = 0;
    for (const on of this.gpu.values()) n += on.bytes;
    return n;
  }

  /** The identity of each texture on the GPU, by key (the tests: a texture sent again gets another). */
  ids(): Record<string, number> {
    return Object.fromEntries([...this.gpu].map(([k, on]) => [k, on.texture.id]));
  }

  /** What is on the GPU, by key (the lab's view and the tests). */
  levels(): Record<string, Level> {
    return Object.fromEntries([...this.gpu].map(([k, on]) => [k, on.level]));
  }

  /** A texture changed at its source (a page edited): its pictures decoded again, the one on the GPU kept until the
   *  first new one replaces it. */
  invalidate(key: TextureKey): void {
    this.changes.set(key, (this.changes.get(key) ?? 0) + 1);
    const kept = this.kept.get(key);
    kept?.low?.close();
    kept?.full?.close();
    this.kept.delete(key);
    if (this.gpu.has(key)) this.stale.add(key);
    this.setPlan(this.plan);
  }

  /** The context was lost: the GPU copies are gone; the pictures kept in memory are sent again as needed. */
  contextLost(): void {
    for (const on of this.gpu.values()) on.texture.dispose();
    this.gpu.clear();
    this.stale.clear();
    this.version++;
  }

  dispose(): void {
    this.disposed = true;
    for (const on of this.gpu.values()) on.texture.dispose();
    for (const k of this.kept.values()) {
      k.low?.close();
      k.full?.close();
    }
    this.gpu.clear();
    this.kept.clear();
  }
}
