// The off-screen side of the engine (openspec add-draw-app, design.md § 6; add-draw-motion § 8): `DrawRenderer` draws
// pictures of a document — a still, a frame's pixels, some layers, a cell, parts of recipes — never from the
// interactive canvas, with the options of each, and the blobs a document's pictures come from.
import type {
  BlobId,
  Cell,
  DrawDocument,
  FrameRecipe,
  FramesLayer,
  Id,
  Layer,
  Matrix,
  RecipeStep,
  Rect,
  RenderJob,
} from '@slopesque/draw';

/** The bytes of a document's assets, by id (images, frames sources, mixed or pixelised layers). */
export type DrawBlobs = ReadonlyMap<BlobId, Blob>;

export interface RenderOptions {
  /** The longest side (px); null: the canvas' own size. */
  maxSide: number | null;
  type: 'image/png' | 'image/webp';
  quality: number;
  /** An animation's frame (null: the first one). */
  frame: Id | null;
}

export interface FramePixelsOptions {
  maxSide: number | null;
  frame: Id;
}

/** Some layers rendered (« Mixer » in a picture, « Pixelliser », the layers panel's thumbnails). */
export interface LayersRenderOptions {
  /** The longest side (px); null: the box's own pixels (a mix: integer pixels, one per board pixel). */
  maxSide: number | null;
  /** `auto`: WebP 0.92 when every pixel is opaque, else PNG (lossless edges and transparency). */
  type: 'image/png' | 'image/webp' | 'auto';
  /** The animation frame drawn (an animated layer: its cell on it; frame null: the first) — add-draw-app 4.6. */
  at?: { doc: DrawDocument; frame: Id | null };
}

/** Steps of one level's recipe to draw: the level seen as a document (its stamps, canvas, assets), the recipe they
 *  come from (its frame: the cells'), the steps, and the matrix from the level's plane to the picture's. */
export interface RecipePart {
  view: DrawDocument;
  recipe: FrameRecipe;
  steps: readonly RecipeStep[];
  matrix: Matrix;
}

/** A picture rendered: its bytes and its pixels. */
export interface RenderedPicture {
  blob: Blob;
  w: number;
  h: number;
}

/** Pictures of a document, rendered off screen (never from the interactive canvas). */
export interface DrawRenderer {
  /** The work as an image: its board (« Libre »: cropped to its content), at most `maxSide` px on its long side. */
  still(doc: DrawDocument, blobs: DrawBlobs, o: RenderOptions): Promise<Blob>;
  /** These layers as they are shown (their transforms, opacity, masks and effects), bottom first, without the
   *  background, in `box` (board px) — added for the layers panel and « Mixer » (add-draw-app 2.17, 2.19). */
  layers(layers: readonly Layer[], blobs: DrawBlobs, box: Rect, o: LayersRenderOptions): Promise<RenderedPicture>;
  /** An animation's frame as pixels, the still's box at most `maxSide` px (the GIF's frames) — add-draw-app 4.10. */
  pixels(doc: DrawDocument, blobs: DrawBlobs, o: FramePixelsOptions): Promise<ImageData>;
  /** A cell of an animated layer — its base, then its stamps — as a PNG at the layer's w × h (a flattening, the
   *  picture a layer keeps when the animation becomes still) — add-draw-app 4.6. */
  cell(doc: DrawDocument, blobs: DrawBlobs, layer: FramesLayer, cell: Cell): Promise<RenderedPicture>;
  /** Parts of recipes, bottom first, without a background, in `box` (px of the picture's plane) at `scale` (picture
   *  px per plane px): a baked mix's or a frozen composition's pictures (scale 1, `type` as a mix's) —
   *  add-draw-motion § 8. */
  parts(
    parts: readonly RecipePart[],
    blobs: DrawBlobs,
    box: Rect,
    o: { scale: number; type: LayersRenderOptions['type'] },
  ): Promise<RenderedPicture>;
  /** A group of a job the model asked (a baked mix, a frozen composition, a composition mixed into cells, a cell
   *  alone): its recipe drawn in the job's box, one pixel per px of the recipe's plane (`view`: the level the recipe
   *  comes from), without a background; `type` as a mix's (a cell: PNG) — add-draw-app 4.6, add-draw-motion § 8. */
  job(
    view: DrawDocument,
    job: RenderJob,
    group: number,
    blobs: DrawBlobs,
    o: { type: LayersRenderOptions['type'] },
  ): Promise<RenderedPicture>;
  /** The same, as a bitmap to draw (the rest of the project around a composition, add-draw-motion § 11). */
  bitmap(parts: readonly RecipePart[], blobs: DrawBlobs, box: Rect, scale: number): Promise<ImageBitmap>;
  /** Its caches released — once the stills and pixels being rendered are done. */
  dispose(): void;
}
