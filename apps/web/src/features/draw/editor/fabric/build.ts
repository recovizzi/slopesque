// A layer as a Fabric object, built in the layer's local plane (place.ts then puts it on the board): a shape is the
// model's own path of it (`shapePath`: exactly what « Points », « Mixer » and the SVG will see), a vector its paths,
// an ink layer its strokes, a text a Fabric text, an image its decoded picture (a placeholder of its size while it
// decodes: `pending` says when to build it again). Masks and effects (M2), an animated layer's frames (M4) and a
// blurring zone (M2) are not drawn yet: an empty box of their size stands for them, so they can be chosen and moved.
import { FabricImage, FabricText, Group, Path, Rect, type FabricObject } from 'fabric';
import {
  IDENTITY_MATRIX,
  pathD,
  shapePath,
  type ImageLayer,
  type InkLayer,
  type Layer,
  type Path as DocPath,
  type Pt,
  type TextLayer,
} from '@slopesque/draw';
import { FONT_FAMILIES } from '../fonts/families';
import type { DrawBlobs } from '../types';
import { applyEffects } from './effects';
import type { ImageCache } from './images';

export interface Built {
  obj: FabricObject;
  /** Where the object's centre falls in the layer's local plane. */
  centre: Pt;
  /** A picture still decoding: build the layer again once it settles. */
  pending?: Promise<unknown>;
}

export interface BuildContext {
  blobs: DrawBlobs;
  images: ImageCache;
}

/** A path of the document (its paints, its fill rule). */
function pathObject(p: DocPath): FabricObject | null {
  const d = pathD(p, IDENTITY_MATRIX);
  if (!d) return null;
  return new Path(d, {
    fill: p.fill,
    fillRule: p.rule,
    stroke: p.stroke?.paint ?? null,
    strokeWidth: p.stroke?.width ?? 0,
    strokeLineJoin: p.stroke?.join ?? 'round',
    strokeLineCap: p.stroke?.cap ?? 'round',
  });
}

/** One object, or a group of several (an empty group: nothing to show). */
const gather = (objs: FabricObject[]): FabricObject => (objs.length === 1 ? objs[0] : new Group(objs));

/** A box of the layer's size, drawn by nothing (an image decoding, a kind not drawn yet). */
const emptyBox = (w: number, h: number) =>
  new Rect({ left: 0, top: 0, width: w, height: h, fill: null, stroke: null, strokeWidth: 0 });

function text(l: TextLayer): FabricObject {
  return new FabricText(l.text, {
    left: 0,
    top: 0,
    fontFamily: FONT_FAMILIES[l.font],
    fontSize: l.size,
    fontWeight: l.weight,
    fontStyle: l.italic ? 'italic' : 'normal',
    textAlign: l.align,
    lineHeight: l.lineHeight,
    fill: l.fill,
    stroke: l.stroke?.paint ?? null,
    strokeWidth: l.stroke?.width ?? 0,
  });
}

/** An ink layer's strokes: each one a line of its size through its points (round ends).
 *  TODO(M2, 2.1): the stroke's perfect-freehand outline, from the package, once it has it. */
function ink(l: InkLayer): FabricObject {
  const strokes = l.strokes.flatMap(s => {
    if (s.pts.length < 2) return [];
    let d = `M${s.pts[0]} ${s.pts[1]}`;
    for (let i = 2; i + 1 < s.pts.length; i += 2) d += ` L${s.pts[i]} ${s.pts[i + 1]}`;
    if (s.pts.length === 2) d += ` L${s.pts[0]} ${s.pts[1]}`;
    return [
      new Path(d, {
        fill: null,
        stroke: s.colour,
        strokeWidth: s.size,
        strokeLineCap: 'round',
        strokeLineJoin: 'round',
      }),
    ];
  });
  return strokes.length === 1 ? strokes[0] : new Group(strokes);
}

function image(l: ImageLayer, ctx: BuildContext): Built {
  const el = ctx.images.get(l.asset);
  if (!el) {
    const blob = ctx.blobs.get(l.asset);
    return { obj: emptyBox(l.w, l.h), centre: { x: 0, y: 0 }, pending: blob && ctx.images.load(l.asset, blob) };
  }
  const crop = l.crop ?? { x: 0, y: 0, w: el.naturalWidth, h: el.naturalHeight };
  const img = new FabricImage(el, { left: 0, top: 0, cropX: crop.x, cropY: crop.y, width: crop.w, height: crop.h });
  // the stored picture may be smaller than the layer (recompressed): stretched to the layer's size
  if (crop.w !== l.w || crop.h !== l.h) img.set({ scaleX: l.w / crop.w, scaleY: l.h / crop.h });
  return { obj: img.scaleX === 1 && img.scaleY === 1 ? img : new Group([img]), centre: { x: 0, y: 0 } };
}

/** The layer's object, in its local plane. */
export function buildLayer(layer: Layer, ctx: BuildContext): Built {
  let obj: FabricObject;
  switch (layer.kind) {
    case 'shape':
      obj = pathObject(shapePath(layer, '')) ?? emptyBox(layer.w, layer.h);
      break;
    case 'vector':
      obj = gather(layer.items.flatMap(p => pathObject(p) ?? []));
      break;
    case 'text':
      obj = text(layer);
      break;
    case 'ink':
      obj = ink(layer);
      break;
    case 'image':
      return applyEffects(image(layer, ctx), layer);
    case 'frames': // TODO(M4): the current frame's cell
    case 'zone': // TODO(M2, 2.12): what is painted under it, blurred or pixelated
      obj = emptyBox(layer.w, layer.h);
      break;
  }
  const c = obj.getCenterPoint();
  return applyEffects({ obj, centre: { x: c.x, y: c.y } }, layer);
}
