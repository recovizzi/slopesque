// The « Vitré » effect on Fabric (spec « Couleur avancée et effets », scenario « Un rectangle vitré »): frosted glass.
// What is already painted under the layer — the board and the layers below, read from the canvas being drawn, as a
// blurring zone does (zone.ts) — is blurred, cut to the layer's shape, then the layer itself is painted over it: its
// tint, at its own colours' opacity. Like CSS `backdrop-filter`, limited to the shape; the layer's opacity fades both.
// Done while the object's cached picture is drawn on the canvas (`drawCacheOnCanvas`), in device pixels:
// 1. the shape: the cached picture's alpha divided by the layer's faintest paint (`faintestPaint`: a white at 40 %
//    covers whole) — the picture added to itself (`lighter`) that many times —, kept per cache render (`drawObject`
//    marks it stale: a move or a turn reuses it);
// 2. the backdrop: the canvas under the picture's box (grown by the blur's reach, so the edge is not faded by the
//    empty outside), blurred by `blur` canvas px (× the view's zoom and the screen's density, as the Flou), kept to
//    the shape (`destination-in`) and drawn without the layer's shadow or blur filter;
// 3. the layer's own picture, as always (its blur and shadow, effects.ts).
// The same object on screen, in exports, thumbnails, Mixer (which bakes it: the backdrop is what the mix holds under
// the layer) and each frame of an animation (that frame's backdrop). Nothing is kept from a render to the next but
// the shape: the backdrop under a dragged layer changes at each frame.
import type { FabricObject } from 'fabric';
import type { Effect } from '@slopesque/draw';
import { deviceBox } from './zone';

export type GlassEffect = Extract<Effect, { kind: 'glass' }>;

type Cached = ThisParameterType<FabricObject['drawCacheOnCanvas']>;
type Box = { x: number; y: number; w: number; h: number };

/** At most this many copies make the shape (a fainter paint than 1/16 is not covered whole). */
const MAX_COPIES = 16;
/** A blur shorter than this (device px) is none. */
const BLUR_MIN = 0.5;
/** A wider blur is made on a copy made smaller to bring it down to this (device px). */
const LOW_DEVIATION = 3;

/** How many copies of the picture, the last one partly, make its faintest paint opaque. */
export function copies(faintest: number): { whole: number; last: number } {
  const n = 1 / Math.max(1 / MAX_COPIES, Math.min(1, faintest));
  const whole = Math.floor(n + 1e-6);
  const last = n - whole;
  return { whole, last: last > 1e-3 ? last : 0 };
}

/** The shape: the picture's alpha divided by its faintest paint (`lighter` adds alphas). */
function paintShape(picture: CanvasImageSource, w: number, h: number, faintest: number, into: OffscreenCanvas | null) {
  const out = into && into.width === w && into.height === h ? into : new OffscreenCanvas(w, h);
  const ctx = out.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'lighter';
  const { whole, last } = copies(faintest);
  for (let i = 0; i < whole; i++) ctx.drawImage(picture, 0, 0);
  if (last) {
    ctx.globalAlpha = last;
    ctx.drawImage(picture, 0, 0);
    ctx.globalAlpha = 1;
  }
  return out;
}

const scratches: (OffscreenCanvas | undefined)[] = [];

/** A cleared scratch canvas of this size, its context reset (one per slot, reused: a glass is drawn at once). */
function scratch(slot: number, w: number, h: number) {
  let c = scratches[slot];
  if (!c || c.width !== w || c.height !== h) c = scratches[slot] = new OffscreenCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx?.reset();
  return ctx;
}

/** The canvas under `box`, blurred by `blur` device px, kept to the shape drawn through `m` (null: no canvas). A wide
 *  blur is made on a smaller copy (its deviation there `LOW_DEVIATION`), then stretched back: the same picture, much
 *  less work (a wide blur has no fine detail to lose). */
function frosted(source: CanvasImageSource, box: Box, blur: number, shape: OffscreenCanvas, m: DOMMatrix) {
  const k = Math.max(1, blur / LOW_DEVIATION);
  const low = scratch(0, Math.ceil(box.w / k), Math.ceil(box.h / k));
  const ctx = scratch(1, box.w, box.h);
  if (!low || !ctx) return null;
  low.imageSmoothingQuality = 'medium';
  low.filter = blur >= BLUR_MIN ? `blur(${blur / k}px)` : 'none';
  low.drawImage(source, box.x, box.y, box.w, box.h, 0, 0, low.canvas.width, low.canvas.height);
  ctx.drawImage(low.canvas, 0, 0, low.canvas.width * k, low.canvas.height * k);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.setTransform(new DOMMatrix([1, 0, 0, 1, -box.x, -box.y]).multiply(m));
  ctx.drawImage(shape, 0, 0);
  return ctx.canvas;
}

/** The object drawn over a frosted glass of what is under it. `faintest`: its faintest paint (`faintestPaint`). */
export function withGlass(obj: FabricObject, e: GlassEffect, faintest: number) {
  let shape: OffscreenCanvas | null = null;
  let stale = true;
  const render = obj.drawObject;
  obj.drawObject = function (this: FabricObject, ctx, forClipping, context) {
    render.call(this, ctx, forClipping, context);
    stale = true;
  };
  const draw = obj.drawCacheOnCanvas;
  obj.drawCacheOnCanvas = function (this: Cached, ctx: CanvasRenderingContext2D) {
    const cache = this._cacheCanvas;
    if (stale || !shape) shape = paintShape(cache, cache.width, cache.height, faintest, shape);
    stale = false;
    // the cached picture's place on the canvas, as Fabric draws it
    const m = ctx
      .getTransform()
      .scale(1 / this.zoomX, 1 / this.zoomY)
      .translate(-this.cacheTranslationX, -this.cacheTranslationY);
    const zoom = (this.canvas?.viewportTransform[0] ?? 1) * this.getCanvasRetinaScaling();
    const blur = e.blur * zoom;
    const box = deviceBox(m, cache.width, cache.height, Math.ceil(2 * blur), ctx.canvas);
    const glass = shape && box.w >= 1 && box.h >= 1 ? frosted(ctx.canvas, box, blur, shape, m) : null;
    if (glass) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.filter = 'none';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.drawImage(glass, box.x, box.y);
      ctx.restore();
    }
    draw.call(this, ctx);
  };
}
