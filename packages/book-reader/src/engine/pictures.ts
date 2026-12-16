// The book's pictures for the engine: the texture store fed with the plan of the spread shown (its neighbours in
// full, the rest small, within the memory budget: 128 MB in the panel and on a phone, 256 elsewhere), what the arrival
// waits for (the cover's and the first spread's pictures), the materials given their textures when they change.
import type { WebGLRenderer } from 'three';
import type { BookDims } from '../book/layout.js';
import type { BookSource } from '../book/source.js';
import type { BookMeshes } from '../scene/book-mesh.js';
import { TextureStore } from '../scene/texture-store.js';
import { gpuBytes, keptDressing, lodPlan, texturesOf, type Level, type TextureKey } from '../textures/lod.js';
import { bindTextures, disposePlaceholders, placeholders } from './bind.js';

const MB = 1024 * 1024;

export class Pictures {
  readonly store: TextureStore;
  private readonly holders = placeholders();
  private bound = -1;
  private kept: TextureKey[] | null = null;
  /** The position the plan was made for. */
  planned = -1;

  constructor(
    private readonly d: BookDims,
    private readonly source: BookSource,
    private readonly budgetMb: number,
    anisotropy: number,
    changed: () => void,
  ) {
    this.store = new TextureStore(source, () => anisotropy, changed);
  }

  plan(position: number): void {
    this.planned = position;
    const bytes = (k: TextureKey, l: Level) => {
      const s = this.source.size(k, l);
      return s ? gpuBytes(s.w, s.h) : 0;
    };
    // the dressing kept for the book's life: chosen once (its sizes do not change)
    this.kept ??= keptDressing(this.d, this.budgetMb * MB, bytes);
    this.store.setPlan(lodPlan(this.d, position, this.budgetMb * MB, bytes, this.kept));
  }

  /** The share of the arrival's pictures decoded (0 → 1). */
  arrivalReady(): number {
    const keys = [...new Set([...texturesOf(this.d, 0), ...texturesOf(this.d, 1)])];
    return keys.filter(k => this.store.ready([k])).length / keys.length;
  }

  /** The decoded pictures sent to the GPU: one (or all, in test mode). */
  upload(renderer: WebGLRenderer, all: boolean): void {
    if (all) while (this.store.upload(renderer));
    else this.store.upload(renderer);
  }

  /** The materials given the textures again when the store changed (a disposed texture is never drawn). */
  rebind(meshes: BookMeshes, force = false): void {
    if (!force && this.store.version === this.bound) return;
    this.bound = this.store.version;
    bindTextures(meshes, k => this.store.get(k), this.holders);
  }

  dispose(): void {
    this.store.dispose();
    disposePlaceholders(this.holders);
  }
}
