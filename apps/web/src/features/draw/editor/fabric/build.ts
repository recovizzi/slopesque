// A layer as a Fabric object, built in the layer's local plane (place.ts then puts it on the board): a shape is the
// model's own path of it (`shapePath`: exactly what « Points », « Mixer » and the SVG will see), a vector its paths,
// an ink layer its strokes' outlines (ink.ts), a text a Fabric text (text.ts), an image its decoded picture (a
// placeholder of its size while it decodes or its font loads: `pending` says when to build it again), a blurring zone
// what is painted under it (zone.ts). Every kind but a zone is drawn through its eraser mask (mask.ts), then with its
// effects (effects.ts). An animated layer is the cell of the frame shown (frames.ts; an empty box of its size without
// an animation context, or while it decodes). A composition is what the context's `comps` draws of it (comps.ts: its
// picture at the frame it shows, from the shared cache), then through its mask and effects; without one, an empty box.
// A rich text is the picture its host made of it (add-book-app design.md § 5), laid on its box like an image; without
// one yet, an empty box.
import { FabricImage, Group, Path, Rect, type FabricObject } from 'fabric';
import {
  drawnOfShown,
  IDENTITY_MATRIX,
  pathD,
  shapePath,
  type CompLayer,
  type FrameRecipe,
  type ImageLayer,
  type Layer,
  type Path as DocPath,
  type Pt,
} from '@slopesque/draw';
import type { DrawBlobs } from '../types';
import { buildDrawnText } from './drawn';
import { applyEffects } from './effects';
import { buildFrames, type AnimContext } from './frames';
import type { ImageCache } from './images';
import { inkObject } from './ink';
import { withMask } from './mask';
import { buildText } from './text';
import { ZoneObject } from './zone';

export interface Built {
  obj: FabricObject;
  /** Where the object's centre falls in the layer's local plane. */
  centre: Pt;
  /** A picture still decoding: build the layer again once it settles. */
  pending?: Promise<unknown>;
}

/** What draws a composition (add-draw-motion § 11, § 13): the shared picture cache (comps.ts; `createFabric`,
 *  fabric/index.ts, gives it to the engine and the renderer). */
export interface CompPictures {
  /** The composition's object at the frame it shows — `inner`, its recipe there, when the caller has it (a recipe's
   *  step), else found from the context's frame —, in its plane (the canvas, centred on the canvas' centre:
   *  `compMatrix`); `pending` while what it shows is not ready. */
  build(comp: CompLayer, ctx: BuildContext, inner?: FrameRecipe): Built;
  /** What its object depends on beyond the layer (the frame it shows, its content's version): another value builds
   *  it again (scene.ts). */
  variant(comp: CompLayer, ctx: BuildContext): readonly unknown[];
  /** Everything let go (the editor closes). */
  close(): void;
}

export interface BuildContext {
  blobs: DrawBlobs;
  images: ImageCache;
  /** The level shown and its frame (a still level: no frame; absent: an animated layer and a composition are empty
   *  boxes). */
  anim?: AnimContext;
  /** What draws a composition (absent: an empty box). */
  comps?: CompPictures;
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
export const emptyBox = (w: number, h: number) =>
  new Rect({ left: 0, top: 0, width: w, height: h, fill: null, stroke: null, strokeWidth: 0 });

function image(l: Pick<ImageLayer, 'asset' | 'w' | 'h' | 'crop'>, ctx: BuildContext): Built {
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

/** The layer's mask then its effects (fabric/effects.ts) on its object: the same on screen and in the renderer. */
const finish = (built: Built, layer: Layer): Built =>
  applyEffects({ ...built, obj: withMask(built.obj, layer.mask, built.centre) }, layer);

/** A composition's object (its picture at the frame it shows, or at `inner`), through its mask and effects. */
export const buildComp = (comp: CompLayer, ctx: BuildContext, inner?: FrameRecipe): Built =>
  finish(ctx.comps?.build(comp, ctx, inner) ?? { obj: emptyBox(0, 0), centre: { x: 0, y: 0 } }, comp);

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
    case 'text': {
      const drawn = drawnOfShown(layer); // an evolving text on a frame: revealed, or two (fabric/drawn.ts)
      return finish(drawn ? buildDrawnText(layer, drawn) : buildText(layer), layer);
    }
    case 'ink':
      obj = inkObject(layer);
      break;
    case 'image':
      return finish(image(layer, ctx), layer);
    case 'frames':
      return finish(buildFrames(layer, ctx), layer);
    case 'zone':
      return { obj: new ZoneObject(layer), centre: { x: 0, y: 0 } };
    case 'comp':
      return buildComp(layer, ctx);
    case 'rich': {
      const { picture: asset, w, h } = layer;
      const built = asset ? image({ asset, w, h, crop: null }, ctx) : { obj: emptyBox(w, h), centre: { x: 0, y: 0 } };
      return finish(built, layer);
    }
  }
  const c = obj.getCenterPoint();
  return finish({ obj, centre: { x: c.x, y: c.y } }, layer);
}
