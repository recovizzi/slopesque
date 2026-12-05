// The DrawRenderer on Fabric (design.md § 6, § 8 « Export », « Mixage »): a StaticCanvas built from the document —
// never from the interactive canvas (with Fabric 7.4, the guides' extension there makes toDataURL fail) —, the same
// objects as the interactive canvas (build.ts), every picture decoded and every font loaded first; encoded by the
// browser (`toBlob`: PNG, or WebP at the quality asked). `still`: the board's size (or « Libre » cropped to its
// content: `contentBounds`), its longest side brought to `maxSide`, the background painted (a transparent one stays
// transparent). `layers`: some layers alone in a box of the board, without the background — a mix's picture (integer
// pixels, one per board pixel), a pixelised layer (rendered straight: its transform given), a thumbnail. An
// animation's frame (`still`, `pixels`): its recipe (`drawnLayers`: the layers visible on it at their state there,
// an evolving layer computed, an animated layer its cell — frames.ts), every picture decoded first; `cell`: one cell
// alone at its layer's size (a flattening, back to still).
import { StaticCanvas, type TMat2D } from 'fabric';
import {
  frameIndex,
  levelRecipe,
  type Cell,
  type DrawDocument,
  type FramesLayer,
  type Id,
  type Layer,
  type Rect,
} from '@slopesque/draw';
import type {
  DrawRenderer,
  FramePixelsOptions,
  LayersRenderOptions,
  RenderedPicture,
  RenderOptions,
} from '../engine/types';
import { loadFonts } from '../fonts/load';
import { measureText } from '../fonts/measure';
import { stillBox, stillScale } from '../still';
import type { DrawBlobs } from '../types';
import { buildLayer, type BuildContext } from './build';
import { effectCaching } from './effects';
import { cellObject, type CellCache } from './frames';
import type { ImageCache } from './images';
import type { KitCaches } from './index';
import { place } from './place';

type Reader<T> = (el: HTMLCanvasElement) => Promise<T>;

/** WebP's quality for a mixed or pixelised layer (design.md § 8). */
export const MIX_QUALITY = 0.92;

const encode = (el: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) =>
    el.toBlob(b => (b ? resolve(b) : reject(new Error('render: the browser made no picture'))), type, quality),
  );

/** Every pixel of the canvas is opaque. */
function opaque(el: HTMLCanvasElement): boolean {
  const data = el.getContext('2d')?.getImageData(0, 0, el.width, el.height).data;
  if (!data) return false;
  for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) return false;
  return true;
}

/** Building a layer again while its pictures arrive: a few rounds at most (a file, then a stamp's picture). */
const ROUNDS = 4;

/** A layer's object once everything it shows is ready (what is still missing after a few rounds: left empty). */
async function settled<T extends { pending?: Promise<unknown> }>(build: () => T): Promise<T> {
  let b = build();
  for (let i = 0; b.pending && i < ROUNDS; i++) {
    await b.pending.catch(() => undefined);
    b = build();
  }
  return b;
}

/** What a frame of a document draws, bottom first (`frame` null: a still document; an unknown one: the first): its
 *  recipe's steps (the model's `levelRecipe`: the layers visible there, each at its state — an evolving layer
 *  computed, a « Fondu » text twice, a « Machine à écrire » revealing its graphemes: fabric/drawn.ts —, an animated
 *  layer by its cell, a composition at its inner frame). */
export function drawnLayers(doc: DrawDocument, frame: Id | null): Layer[] {
  const index = doc.timeline ? Math.max(0, frame ? frameIndex(doc, frame) : 0) : null;
  return levelRecipe(doc, index, { measure: measureText }).steps.map(s => s.layer);
}

/** The animation frame a list of layers is drawn on (none: a still document, or no frame given). */
function animAt(at: LayersRenderOptions['at']): { doc: DrawDocument; frame: Id } | undefined {
  const frame = at && (at.frame ?? at.doc.timeline?.frames[0]?.id);
  return at?.doc.timeline && frame ? { doc: at.doc, frame } : undefined;
}

export class FabricRenderer implements DrawRenderer {
  private readonly images: ImageCache;
  private readonly cells: CellCache;
  private readonly comps: KitCaches['comps'];

  constructor({ images, cells, comps }: KitCaches) {
    this.images = images;
    this.cells = cells;
    this.comps = comps;
  }

  /** The layers drawn on a canvas of `size`, seen through `view`, then read by `read`. */
  private async paint<T>(
    layers: readonly Layer[],
    blobs: DrawBlobs,
    size: { width: number; height: number; background: string },
    view: TMat2D,
    read: (el: HTMLCanvasElement) => Promise<T>,
    frame?: { doc: DrawDocument; frame: Id },
  ): Promise<T> {
    await loadFonts(layers.flatMap(l => (l.kind === 'text' ? [l.font] : []))); // before measuring and painting
    const anim = frame && { ...frame, onion: false, cells: this.cells };
    const ctx: BuildContext = { blobs, images: this.images, anim, comps: this.comps };
    await Promise.all(
      layers.flatMap(l => {
        const blob = l.kind === 'image' ? blobs.get(l.asset) : undefined;
        return l.kind === 'image' && blob ? [this.images.load(l.asset, blob)] : [];
      }),
    );
    const canvas = new StaticCanvas(undefined, {
      width: size.width,
      height: size.height,
      enableRetinaScaling: false,
      renderOnAddRemove: false,
      backgroundColor: size.background,
    });
    try {
      canvas.setViewportTransform(view);
      for (const l of layers) {
        const b = l.kind === 'frames' ? await settled(() => buildLayer(l, ctx)) : buildLayer(l, ctx);
        place(b.obj, l.t, b.centre);
        b.obj.set({ opacity: l.opacity, objectCaching: effectCaching(l) });
        canvas.add(b.obj);
      }
      canvas.renderAll();
      return await read(canvas.getElement());
    } finally {
      void canvas.dispose();
    }
  }

  /** The work's still box on frame `frame` (null: a still document, or the first frame), read by `read`. */
  private board<T>(doc: DrawDocument, blobs: DrawBlobs, maxSide: number | null, frame: Id | null, read: Reader<T>) {
    const box = stillBox(doc);
    const k = stillScale(box, maxSide);
    const size = {
      width: Math.max(1, Math.round(box.w * k)),
      height: Math.max(1, Math.round(box.h * k)),
      background: doc.canvas.background ?? '',
    };
    const at = frame ?? doc.timeline?.frames[0]?.id ?? null;
    const anim = doc.timeline && at ? { doc, frame: at } : undefined;
    return this.paint(drawnLayers(doc, at), blobs, size, [k, 0, 0, k, -box.x * k, -box.y * k], read, anim);
  }

  still(doc: DrawDocument, blobs: DrawBlobs, o: RenderOptions): Promise<Blob> {
    return this.board(doc, blobs, o.maxSide, o.frame, el => encode(el, o.type, o.quality));
  }

  pixels(doc: DrawDocument, blobs: DrawBlobs, o: FramePixelsOptions): Promise<ImageData> {
    return this.board(doc, blobs, o.maxSide, o.frame, el => {
      const data = el.getContext('2d')?.getImageData(0, 0, el.width, el.height);
      return data ? Promise.resolve(data) : Promise.reject(new Error('render: no 2D context'));
    });
  }

  async cell(doc: DrawDocument, blobs: DrawBlobs, layer: FramesLayer, cell: Cell): Promise<RenderedPicture> {
    const anim = { doc, frame: null, onion: false, cells: this.cells };
    const ctx: BuildContext = { blobs, images: this.images, anim };
    const alone = { ...layer, cells: { cell } }; // the cell as it was given, whatever the layer holds now
    const b = await settled(() => cellObject(alone, 'cell', anim, ctx));
    const w = Math.max(1, Math.round(layer.w));
    const h = Math.max(1, Math.round(layer.h));
    const canvas = new StaticCanvas(undefined, { width: w, height: h, enableRetinaScaling: false });
    try {
      canvas.setViewportTransform([1, 0, 0, 1, w / 2, h / 2]);
      canvas.add(b.obj);
      canvas.renderAll();
      return { blob: await encode(canvas.getElement(), 'image/png'), w, h };
    } finally {
      void canvas.dispose();
    }
  }

  layers(layers: readonly Layer[], blobs: DrawBlobs, box: Rect, o: LayersRenderOptions): Promise<RenderedPicture> {
    const k = stillScale(box, o.maxSide);
    const w = Math.max(1, Math.round(box.w * k));
    const h = Math.max(1, Math.round(box.h * k));
    return this.paint(
      layers,
      blobs,
      { width: w, height: h, background: '' },
      [k, 0, 0, k, -box.x * k, -box.y * k],
      async el => {
        const type = o.type === 'auto' ? (opaque(el) ? 'image/webp' : 'image/png') : o.type;
        return { blob: await encode(el, type, MIX_QUALITY), w, h };
      },
      animAt(o.at),
    );
  }

  dispose() {
    this.images.clear();
    this.cells.close();
  }
}
