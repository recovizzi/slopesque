// A page's drawing to a picture (spec T-153, T-156): the drawing's own renderer, off screen — `createFabric()`, a still
// of a box (`still({ box, maxSide })`), never an editor mounted —, a page without paper on white (a JPEG has no
// transparency, and a book's paper is white), its rich layers drawn by their picture at rest (the drawing's renderer
// does that: their text is never laid out here). The renderer's caches are released by the caller (renders.ts) once
// no render came for a short while.
import { onPaper, type DrawDocument, type RenderSpec } from '@slopesque/book';
import { createFabric, type DrawBlobs, type EngineKit } from '../../draw/editor';

/** What turns a drawing into a picture (the tests give their own). */
export interface Rasterizer {
  still(doc: DrawDocument, blobs: DrawBlobs, spec: RenderSpec): Promise<Blob>;
  /** The decoded pictures and caches let go (until the next render). */
  release(): void;
}

/** The drawing's renderer, made when the first render comes and let go by `release`. */
export function fabricRasterizer(): Rasterizer {
  let kit: EngineKit | null = null;
  return {
    still(doc, blobs, spec) {
      kit ??= createFabric();
      const { maxSide, type, quality, box } = spec;
      return kit.renderer.still(onPaper(doc), blobs, { maxSide, type, quality, box, frame: null });
    },
    release() {
      kit?.renderer.dispose();
      kit = null;
    },
  };
}
