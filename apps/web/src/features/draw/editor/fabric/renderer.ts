// The DrawRenderer on Fabric (design.md § 6, § 8 « Export », « Mixage »): a StaticCanvas built from the document —
// never from the interactive canvas (with Fabric 7.4, the guides' extension there makes toDataURL fail) —, the same
// objects as the interactive canvas (build.ts), every picture decoded and every font loaded first; encoded by the
// browser (`toBlob`: PNG, or WebP at the quality asked). `still`: the board's size (or « Libre » cropped to its
// content: `contentBounds`), its longest side brought to `maxSide`, the background painted (a transparent one stays
// transparent). `layers`: some layers alone in a box of the board, without the background — a mix's picture (integer
// pixels, one per board pixel), a pixelised layer (rendered straight: its transform given), a thumbnail.
import { StaticCanvas, type TMat2D } from 'fabric';
import { contentBounds, FORMATS, type DrawDocument, type Layer, type Rect } from '@slopesque/draw';
import type { DrawRenderer, LayersRenderOptions, RenderedPicture, RenderOptions } from '../engine/types';
import { loadFonts } from '../fonts/load';
import { measureText } from '../fonts/measure';
import type { DrawBlobs } from '../types';
import { buildLayer, type BuildContext } from './build';
import { effectCaching } from './effects';
import type { ImageCache } from './images';
import { place } from './place';

/** The part of the board a still shows: the board, or « Libre »'s content cut to the board, in whole pixels (the board
 *  when nothing is drawn on it); what goes past the board (under its veil) is never shown. */
export function stillBox(doc: DrawDocument): Rect {
  const board = { x: 0, y: 0, w: doc.canvas.width, h: doc.canvas.height };
  const c = FORMATS[doc.canvas.format].grows ? contentBounds(doc, measureText) : null;
  if (!c) return board;
  const x0 = Math.max(0, Math.floor(c.x));
  const y0 = Math.max(0, Math.floor(c.y));
  const x1 = Math.min(board.w, Math.ceil(c.x + c.w));
  const y1 = Math.min(board.h, Math.ceil(c.y + c.h));
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : board;
}

/** The scale of a still: its longest side at most `maxSide` (never enlarged). */
export const stillScale = (box: Rect, maxSide: number | null) =>
  maxSide === null ? 1 : Math.min(1, maxSide / Math.max(box.w, box.h));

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

export class FabricRenderer implements DrawRenderer {
  constructor(private readonly images: ImageCache) {}

  /** The layers drawn on a canvas of `size`, seen through `view`, then read by `read`. */
  private async paint<T>(
    layers: readonly Layer[],
    blobs: DrawBlobs,
    size: { width: number; height: number; background: string },
    view: TMat2D,
    read: (el: HTMLCanvasElement) => Promise<T>,
  ): Promise<T> {
    await loadFonts(layers.flatMap(l => (l.kind === 'text' ? [l.font] : []))); // before measuring and painting
    const ctx: BuildContext = { blobs, images: this.images };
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
        const b = buildLayer(l, ctx);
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

  still(doc: DrawDocument, blobs: DrawBlobs, o: RenderOptions): Promise<Blob> {
    const box = stillBox(doc);
    const k = stillScale(box, o.maxSide);
    const size = {
      width: Math.max(1, Math.round(box.w * k)),
      height: Math.max(1, Math.round(box.h * k)),
      background: doc.canvas.background ?? '',
    };
    const shown = doc.layers.filter(l => !l.hidden);
    return this.paint(shown, blobs, size, [k, 0, 0, k, -box.x * k, -box.y * k], el => encode(el, o.type, o.quality));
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
    );
  }

  dispose() {
    this.images.clear();
  }
}
