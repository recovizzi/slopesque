// An animated layer on Fabric (design.md § 9, add-draw-app 4.5–4.6): the cell of the frame shown — its base (a
// picture of the imported file, a flattened picture, or nothing), then its stamps laid in order by their mode (`over`,
// `under`: beneath what is there, `erase`) — as one picture of the layer's w × h in its local plane, drawn through the
// layer's mask and effects like any layer (build.ts). A cell without stamps draws its base itself; a stamped one is
// composed once on an OffscreenCanvas (a StaticCanvas paints its stamps, each built like a layer) and kept in a small
// LRU (≈ 16 cells, keyed by the cell: the model shares cells that did not change, a duplicated frame its cell). What
// is not ready (a file decoding, a stamp's picture or font) is `pending`: the layer is built again once it is. The
// onion skin (`withOnion`, below) adds the frame before.
import { FabricObject, Group, StaticCanvas } from 'fabric';
import {
  cellRecipe,
  frameIndex,
  visibleAt,
  type Cell,
  type DrawDocument,
  type FramesLayer,
  type Id,
  type Layer,
} from '@slopesque/draw';
import { Lru } from '../anim/lru';
import { sourceIndices, type FrameSources } from '../anim/sources';
import { buildLayer, emptyBox, type BuildContext, type Built } from './build';
import { effectCaching } from './effects';
import { drawPicture } from './picture';
import { place } from './place';

/** Composed cells kept (design.md § 9: « un cache LRU d'environ 16 images composées »). */
export const COMPOSED_CELLS = 16;

/** What an animated layer is drawn with in a document: the document, the frame shown, the onion skin, the cells. */
export interface AnimContext {
  doc: DrawDocument;
  /** The frame shown (null: the first one). */
  frame: Id | null;
  onion: boolean;
  cells: CellCache;
}

/** A picture to draw, or what it waits for (null: nothing to draw, a blank cell). */
export type CellPicture = { picture: CanvasImageSource | null } | { pending: Promise<unknown> };

/** The frame shown by a context: its own, else the timeline's first. */
export const shownFrame = (a: AnimContext): Id | null => a.frame ?? a.doc.timeline?.frames[0]?.id ?? null;

/** Is the layer shown on the context's frame (no animation context: when it is not hidden)? */
export function shownAt(ctx: BuildContext, layer: Layer): boolean {
  const a = ctx.anim;
  const frame = a && shownFrame(a);
  if (!a || !frame) return !layer.hidden;
  return visibleAt(a.doc, layer, Math.max(0, frameIndex(a.doc, frame)));
}

/** A picture drawn at the layer's size, centred on its origin (never on a cache of its own: it is one picture). */
class PictureObject extends FabricObject {
  constructor(
    private readonly picture: CanvasImageSource | null,
    w: number,
    h: number,
  ) {
    super({ width: w, height: h, fill: null, stroke: null, strokeWidth: 0, objectCaching: false });
  }

  override _render(ctx: CanvasRenderingContext2D) {
    if (this.picture) drawPicture(ctx, this.picture, this.width, this.height);
  }
}

const COMPOSITE = { over: 'source-over', under: 'destination-over', erase: 'destination-out' } as const;

export class CellCache {
  /** A cell let go is not emptied: the object of the canvas may still draw it (picture.ts). */
  private readonly composed = new Lru<Cell, OffscreenCanvas>(COMPOSED_CELLS);

  constructor(readonly sources: FrameSources) {}

  /** The cell's base picture (null: blank), or what it waits for. */
  private base(l: FramesLayer, cell: Cell, doc: DrawDocument, ctx: BuildContext): CellPicture {
    const b = cell.base;
    if (b.from === 'blank') return { picture: null };
    if (b.from === 'flat') {
      const el = ctx.images.get(b.asset);
      if (el) return { picture: el };
      const blob = ctx.blobs.get(b.asset);
      return blob ? { pending: ctx.images.load(b.asset, blob) } : { picture: null };
    }
    const src = l.source;
    if (!src) return { picture: null };
    const bitmap = this.sources.get(src.asset, l.w, l.h, b.index);
    if (bitmap) return { picture: bitmap };
    const blob = ctx.blobs.get(src.asset);
    const type = doc.assets[src.asset]?.mime ?? 'image/gif';
    return blob ? { pending: this.sources.load(src.asset, blob, type, l.w, l.h, sourceIndices(l)) } : { picture: null };
  }

  /** The picture of a cell: its base when it has no stamps, else its composition (kept), or what it waits for. */
  picture(l: FramesLayer, cell: Cell, doc: DrawDocument, ctx: BuildContext): CellPicture {
    const kept = this.composed.get(cell);
    if (kept) return { picture: kept };
    const base = this.base(l, cell, doc, ctx);
    if ('pending' in base) return base;
    const recipe = cellRecipe(doc, l, cell);
    if (!recipe.stamps.length) return base;
    const plain: BuildContext = { blobs: ctx.blobs, images: ctx.images };
    const built = recipe.stamps.map(s => ({ s, b: buildLayer(s.element, plain) }));
    const waits = built.flatMap(x => (x.b.pending ? [x.b.pending] : []));
    if (waits.length) return { pending: Promise.all(waits) };
    const out = new OffscreenCanvas(Math.max(1, Math.round(l.w)), Math.max(1, Math.round(l.h)));
    const canvas = new StaticCanvas(undefined, {
      width: out.width,
      height: out.height,
      enableRetinaScaling: false,
      renderOnAddRemove: false,
    });
    try {
      canvas.setViewportTransform([1, 0, 0, 1, out.width / 2, out.height / 2]);
      canvas.add(new PictureObject(base.picture, l.w, l.h));
      for (const { s, b } of built) {
        place(b.obj, s.element.t, b.centre);
        b.obj.set({
          opacity: s.element.opacity,
          objectCaching: effectCaching(s.element),
          globalCompositeOperation: COMPOSITE[s.mode],
        });
        canvas.add(b.obj);
      }
      canvas.renderAll();
      out.getContext('2d')?.drawImage(canvas.getElement(), 0, 0);
    } finally {
      void canvas.dispose();
    }
    this.composed.set(cell, out);
    return { picture: out };
  }

  /** The cells composed and kept (a test). */
  get kept() {
    return this.composed.length;
  }

  /** Everything let go: the composed cells, the sources' bitmaps (the project is closed). */
  close() {
    this.composed.clear();
    this.sources.close();
  }
}

/** The cell of `frame` drawn as its layer's object (an empty box while it waits, or without a cell). */
export function cellObject(l: FramesLayer, frame: Id | null, a: AnimContext, ctx: BuildContext): Built {
  const cell = frame ? l.cells[frame] : undefined;
  const got = cell ? a.cells.picture(l, cell, a.doc, ctx) : { picture: null };
  if ('pending' in got) return { obj: emptyBox(l.w, l.h), centre: { x: 0, y: 0 }, pending: got.pending };
  return { obj: new PictureObject(got.picture, l.w, l.h), centre: { x: 0, y: 0 } };
}

/** An animated layer's object: its cell on the frame shown, the frame before under it with the onion skin. */
export function buildFrames(l: FramesLayer, ctx: BuildContext): Built {
  const a = ctx.anim;
  if (!a) return { obj: emptyBox(l.w, l.h), centre: { x: 0, y: 0 } };
  const frame = shownFrame(a);
  const built = cellObject(l, frame, a, ctx);
  return a.onion ? withOnion(built, l, frame, a, ctx) : built;
}

/** What an animated layer's object depends on beyond the layer: its cell on the frame shown, and the onion's. */
export function framesVariant(l: FramesLayer, ctx: BuildContext): readonly unknown[] {
  const a = ctx.anim;
  const frame = a && shownFrame(a);
  if (!a || !frame) return [];
  const prior = a.onion ? frameBefore(a, frame) : null;
  return [l.cells[frame], a.onion, prior ? l.cells[prior] : null];
}

/** The onion skin's opacity. */
const ONION_OPACITY = 0.3;

/** The frame before `frame` (null: the first, or none). */
function frameBefore(a: AnimContext, frame: Id | null): Id | null {
  const frames = a.doc.timeline?.frames ?? [];
  const i = frames.findIndex(f => f.id === frame);
  return i > 0 ? frames[i - 1]!.id : null;
}

/** The onion skin (spec draw-app « Animation : la frise », design.md § 9): on an animated layer, the frame before the
 *  one shown (none before the first) drawn at 30 % under its cell, in the same object — so it follows the layer's
 *  place, mask and effects, and the off-screen renderer (exports, thumbnails), which never asks for it, never shows it.
 *  The cell's object with the frame before under it, faded (as it is when there is none, or while either waits). */
function withOnion(current: Built, l: FramesLayer, frame: Id | null, a: AnimContext, ctx: BuildContext): Built {
  const before = frameBefore(a, frame);
  if (!before || !l.cells[before] || current.pending) return current;
  const under = cellObject(l, before, a, ctx);
  if (under.pending) return { ...current, pending: under.pending };
  under.obj.set({ opacity: ONION_OPACITY });
  return { obj: new Group([under.obj, current.obj]), centre: { x: 0, y: 0 } };
}
