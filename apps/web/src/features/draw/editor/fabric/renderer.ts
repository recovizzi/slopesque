// The DrawRenderer on Fabric (design.md § 6, § 8 « Export », « Mixage »; add-draw-motion § 4, § 13): a StaticCanvas
// built from the document — never from the interactive canvas (with Fabric 7.4, the guides' extension there makes
// toDataURL fail) —, the same objects as the interactive canvas (build.ts), everything they show ready first (a few
// rounds while pictures decode and fonts load); encoded by the browser (PNG, or WebP at the quality asked). `still`
// and `pixels`: a frame's RECIPE (steps.ts: each layer at its state — an evolving layer computed, a « Fondu » text
// twice, a « Machine à écrire » revealing its graphemes, drawn.ts —, an animated layer's cell, a composition as its
// picture, comps.ts) in the board's size (or « Libre » cropped to its content: `contentBounds`), its longest side
// brought to `maxSide`, the background painted (a transparent one stays transparent); the layers that do not change
// from frame to frame drawn once into a band kept for the next frames (bands.ts). `layers`: some layers alone in a
// box of the board, without the background — a mix's picture (integer pixels, one per board pixel), a pixelised layer
// (rendered straight: its transform given), a thumbnail. `parts`, `bitmap`: steps of recipes from several levels,
// each through its matrix (a baked mix's frames, the rest of the project around a composition). `cell`: one cell
// alone at its layer's size (a flattening, back to still). Disposed while a still or a frame's pixels are being rendered
// (the editor closed as the host renders its project's preview), it keeps its caches until the last one is done.
import type { TMat2D } from 'fabric';
import {
  frameIndex,
  IDENTITY_MATRIX,
  levelRecipe,
  multiplyMatrix,
  type Cell,
  type DrawDocument,
  type FramesLayer,
  type Layer,
  type Rect,
  type RenderJob,
} from '@slopesque/draw';
import type {
  DrawRenderer,
  FramePixelsOptions,
  LayersRenderOptions,
  RecipePart,
  RenderedPicture,
  RenderOptions,
} from '../engine/render-types';
import { Lru } from '../anim/lru';
import { loadFonts } from '../fonts/load';
import { currentMeasure } from '../fonts/measure';
import { stillBox, stillScale } from '../still';
import type { DrawBlobs } from '../types';
import { bandKey, bandsOf } from './bands';
import { buildLayer, type BuildContext, type CompPictures } from './build';
import { effectCaching } from './effects';
import { cellObject, type CellCache } from './frames';
import type { ImageCache } from './images';
import type { KitCaches } from './index';
import { place } from './place';
import { recipeContext, stepObjects } from './steps';
import { copyOf, drawObjects, encode, encodeAs, fontsOf, pixelsOf, viewOf, type Made, type Reader } from './surface';

/** The static bands kept (a frame has a few: under and over what changes). */
const BANDS = 8;

export class FabricRenderer implements DrawRenderer {
  private readonly images: ImageCache;
  private readonly cells: CellCache;
  private readonly comps: CompPictures;
  private readonly bands = new Lru<string, OffscreenCanvas>(BANDS, c => {
    c.width = c.height = 0;
  });

  private rendering = 0;
  private disposed = false;

  constructor({ images, cells, comps }: KitCaches) {
    this.images = images;
    this.cells = cells;
    this.comps = comps;
  }

  /** The work's still box on frame `frame` (null: a still document, or the first frame), read by `read`. */
  private async board<T>(
    doc: DrawDocument,
    blobs: DrawBlobs,
    maxSide: number | null,
    frame: string | null,
    read: Reader<T>,
  ) {
    const box = stillBox(doc);
    const k = stillScale(box, maxSide);
    const width = Math.max(1, Math.round(box.w * k));
    const height = Math.max(1, Math.round(box.h * k));
    const background = doc.canvas.background ?? '';
    const index = doc.timeline ? Math.max(0, frame ? frameIndex(doc, frame) : 0) : null;
    await loadFonts(fontsOf(levelRecipe(doc, index).steps)); // before measuring (a new measure once they are) and painting
    const recipe = levelRecipe(doc, index, { measure: currentMeasure() });
    const ctx = recipeContext({ blobs, images: this.images, comps: this.comps }, doc, recipe, this.cells);
    const view = viewOf(box, k);
    const bands = bandsOf(doc, recipe.steps);
    if (!bands) return drawObjects(() => stepObjects(recipe.steps, ctx), { width, height, background }, view, read);
    const out = new OffscreenCanvas(width, height);
    const g = out.getContext('2d');
    if (g && background) {
      g.fillStyle = background;
      g.fillRect(0, 0, width, height);
    }
    const plain = { width, height, background: '' };
    for (const band of bands) {
      const key = band.still ? bandKey(band, `${width}x${height}|${view.join(',')}`) : null;
      let picture = key ? this.bands.get(key) : undefined;
      if (!picture) {
        picture = await drawObjects(() => stepObjects(band.steps, ctx), plain, view, copyOf);
        if (key) this.bands.set(key, picture);
      }
      g?.drawImage(picture, 0, 0);
    }
    return read(out);
  }

  still(doc: DrawDocument, blobs: DrawBlobs, o: RenderOptions): Promise<Blob> {
    return this.held(() => this.board(doc, blobs, o.maxSide, o.frame, el => encode(el, o.type, o.quality)));
  }

  pixels(doc: DrawDocument, blobs: DrawBlobs, o: FramePixelsOptions): Promise<ImageData> {
    return this.held(() =>
      this.board(doc, blobs, o.maxSide, o.frame, el => {
        const data = pixelsOf(el);
        return data ? Promise.resolve(data) : Promise.reject(new Error('render: no 2D context'));
      }),
    );
  }

  /** A render counted from its call (synchronously) to its end: `dispose` waits for the last one. */
  private async held<T>(render: () => Promise<T>): Promise<T> {
    this.rendering++;
    try {
      return await render();
    } finally {
      if (--this.rendering === 0 && this.disposed) this.release();
    }
  }

  cell(doc: DrawDocument, blobs: DrawBlobs, layer: FramesLayer, cell: Cell): Promise<RenderedPicture> {
    const anim = { doc, frame: null, onion: false, cells: this.cells };
    const ctx: BuildContext = { blobs, images: this.images, anim };
    const alone = { ...layer, cells: { cell } }; // the cell as it was given, whatever the layer holds now
    const make = (): Made => {
      const b = cellObject(alone, 'cell', anim, ctx);
      return { objs: [b.obj], pending: b.pending ? [b.pending] : [] };
    };
    const w = Math.max(1, Math.round(layer.w));
    const h = Math.max(1, Math.round(layer.h));
    return drawObjects(make, { width: w, height: h, background: '' }, [1, 0, 0, 1, w / 2, h / 2], async el => ({
      blob: await encode(el, 'image/png'),
      w,
      h,
    }));
  }

  async layers(
    layers: readonly Layer[],
    blobs: DrawBlobs,
    box: Rect,
    o: LayersRenderOptions,
  ): Promise<RenderedPicture> {
    await loadFonts(layers.flatMap(l => (l.kind === 'text' ? [l.font] : []))); // before measuring and painting
    const k = stillScale(box, o.maxSide);
    const w = Math.max(1, Math.round(box.w * k));
    const h = Math.max(1, Math.round(box.h * k));
    const at = o.at;
    const frame = at && (at.frame ?? at.doc.timeline?.frames[0]?.id ?? null);
    const anim = at && { doc: at.doc, frame: frame ?? null, onion: false, cells: this.cells };
    const ctx: BuildContext = { blobs, images: this.images, anim, comps: this.comps };
    const make = (): Made => {
      const built = layers.map(l => {
        const b = buildLayer(l, ctx);
        place(b.obj, l.t, b.centre);
        b.obj.set({ opacity: l.opacity, objectCaching: effectCaching(l) });
        return b;
      });
      return { objs: built.map(b => b.obj), pending: built.flatMap(b => (b.pending ? [b.pending] : [])) };
    };
    const size = { width: w, height: h, background: '' };
    return drawObjects(make, size, viewOf(box, k), el => encodeAs(el, o.type, w, h));
  }

  /** Parts of recipes in `box` at `scale`, each part on its own canvas through its matrix, drawn in order. */
  private async partsCanvas(parts: readonly RecipePart[], blobs: DrawBlobs, box: Rect, scale: number) {
    const width = Math.max(1, Math.round(box.w * scale));
    const height = Math.max(1, Math.round(box.h * scale));
    const out = new OffscreenCanvas(width, height);
    const g = out.getContext('2d');
    const base = { blobs, images: this.images, comps: this.comps };
    for (const p of parts) {
      if (!p.steps.length) continue;
      await loadFonts(fontsOf(p.steps));
      const ctx = recipeContext(base, p.view, p.recipe, this.cells);
      const view = multiplyMatrix(viewOf(box, scale), p.matrix) as TMat2D;
      const size = { width, height, background: '' };
      await drawObjects(
        () => stepObjects(p.steps, ctx),
        size,
        view,
        el => g?.drawImage(el, 0, 0),
      );
    }
    return out;
  }

  async parts(
    parts: readonly RecipePart[],
    blobs: DrawBlobs,
    box: Rect,
    o: { scale: number; type: LayersRenderOptions['type'] },
  ) {
    const el = await this.partsCanvas(parts, blobs, box, o.scale);
    return encodeAs(el, o.type, el.width, el.height);
  }

  async job(
    view: DrawDocument,
    job: RenderJob,
    group: number,
    blobs: DrawBlobs,
    o: { type: LayersRenderOptions['type'] },
  ) {
    const recipe = job.groups[group].recipe;
    const part = { view, recipe, steps: recipe.steps, matrix: IDENTITY_MATRIX };
    const el = await this.partsCanvas([part], blobs, job.box, 1);
    return encodeAs(el, o.type, el.width, el.height);
  }

  async bitmap(parts: readonly RecipePart[], blobs: DrawBlobs, box: Rect, scale: number) {
    return createImageBitmap(await this.partsCanvas(parts, blobs, box, scale));
  }

  dispose() {
    this.disposed = true;
    if (this.rendering === 0) this.release();
  }

  private release() {
    this.images.clear();
    this.cells.close();
    this.comps.close();
    this.bands.clear();
  }
}
