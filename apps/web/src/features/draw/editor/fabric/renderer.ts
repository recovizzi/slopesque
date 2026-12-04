// The DrawRenderer on Fabric (design.md § 6, § 8 « Export »): a StaticCanvas built from the document — never from the
// interactive canvas (with Fabric 7.4, the guides' extension there makes toDataURL fail) —, the board's size (or
// « Libre » cropped to its content: `contentBounds`), its longest side brought to `maxSide`, the background painted
// (a transparent one stays transparent), the same objects as the interactive canvas (build.ts), every picture
// decoded first; encoded by the browser (`toBlob`: PNG, or WebP at the quality asked).
import { StaticCanvas } from 'fabric';
import { contentBounds, FORMATS, type DrawDocument, type Rect } from '@slopesque/draw';
import type { DrawRenderer, RenderOptions } from '../engine/types';
import type { DrawBlobs } from '../types';
import { buildLayer, type BuildContext } from './build';
import type { ImageCache } from './images';
import { place } from './place';

/** The part of the board a still shows: the board, or « Libre »'s content cut to the board, in whole pixels (the board
 *  when nothing is drawn on it); what goes past the board (under its veil) is never shown. */
export function stillBox(doc: DrawDocument): Rect {
  const board = { x: 0, y: 0, w: doc.canvas.width, h: doc.canvas.height };
  const c = FORMATS[doc.canvas.format].grows ? contentBounds(doc) : null;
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

export class FabricRenderer implements DrawRenderer {
  constructor(private readonly images: ImageCache) {}

  async still(doc: DrawDocument, blobs: DrawBlobs, o: RenderOptions): Promise<Blob> {
    const box = stillBox(doc);
    const k = stillScale(box, o.maxSide);
    const width = Math.max(1, Math.round(box.w * k));
    const height = Math.max(1, Math.round(box.h * k));
    const ctx: BuildContext = { blobs, images: this.images };
    const shown = doc.layers.filter(l => !l.hidden);
    await Promise.all(
      shown.flatMap(l => {
        const blob = l.kind === 'image' ? blobs.get(l.asset) : undefined;
        return l.kind === 'image' && blob ? [this.images.load(l.asset, blob)] : [];
      }),
    );
    const canvas = new StaticCanvas(undefined, {
      width,
      height,
      enableRetinaScaling: false,
      renderOnAddRemove: false,
      backgroundColor: doc.canvas.background ?? '',
    });
    try {
      canvas.setViewportTransform([k, 0, 0, k, -box.x * k, -box.y * k]);
      for (const l of shown) {
        const b = buildLayer(l, ctx);
        place(b.obj, l.t, b.centre);
        b.obj.set({ opacity: l.opacity, objectCaching: false });
        canvas.add(b.obj);
      }
      canvas.renderAll();
      const el = canvas.getElement();
      return await new Promise<Blob>((resolve, reject) =>
        el.toBlob(b => (b ? resolve(b) : reject(new Error('still: the browser made no picture'))), o.type, o.quality),
      );
    } finally {
      void canvas.dispose();
    }
  }

  dispose() {
    this.images.clear();
  }
}
