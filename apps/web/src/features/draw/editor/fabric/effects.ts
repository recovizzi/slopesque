// A layer's effects on its Fabric object (design.md § 8 « Effets V1 »), the same on the interactive canvas and in
// the still renderer (both build through build.ts), and the same as the model's SVG (svg/layer.ts):
// - the gradient: a Fabric `Gradient` in place of each paint (fills; an ink stroke's paint), over the layer's local
//   box (`localBounds`) along the model's `gradientGeometry` — in pixels from each painted object's own corner;
// - the shadow: a Fabric `Shadow` on the whole object (its offset on the canvas' axes, times the layer's scale; its
//   blur a canvas `shadowBlur`, i.e. twice `shadowDeviation`): it shadows the object's cached picture, fill and outline
//   together, as `feDropShadow` does the layer's group;
// - the blur: `ctx.filter = blur(radius)` while the object's cached picture is drawn — in canvas pixels, so times the
//   view's zoom and the screen's pixel ratio — as `feGaussianBlur` on the layer's group. A canvas filters a picture
//   before it shadows it: the blur comes before the shadow, the order of the model's effects (ops/effects.ts).
// - the grain (grain.ts): a fixed noise over the object's cached picture, inside it, before its blur and shadow;
// - the glass (glass.ts): what is under the layer blurred inside its shape, drawn just before the object's picture —
//   outside its blur and shadow.
// A layer with any effect but a gradient keeps a cache of its own (`effectCaching`, read where the object's state is
// set).
import { FabricText, Gradient, Group, Shadow, type FabricObject } from 'fabric';
import {
  effectOf,
  faintestPaint,
  gradientGeometry,
  localBounds,
  type Layer,
  type Pt,
  type Rect,
} from '@slopesque/draw';
import { withGlass } from './glass';
import { withGrain } from './grain';

/** The layer's object paints a cached picture of itself: its shadow and its blur apply to that picture whole. */
export const effectCaching = (layer: Pick<Layer, 'effects'>) => layer.effects.some(e => e.kind !== 'gradient');

/** The objects that paint (a group's, down to the leaves). */
const leaves = (obj: FabricObject): FabricObject[] => (obj instanceof Group ? obj.getObjects().flatMap(leaves) : [obj]);

/** A gradient over `box` (the layer's local plane) for an object whose top left corner is at `corner` there. */
function fabricGradient(layer: Layer, box: Rect, corner: { x: number; y: number }) {
  const e = effectOf(layer, 'gradient')!;
  const g = gradientGeometry(e, box);
  const colorStops = [
    { offset: 0, color: e.from },
    { offset: 1, color: e.to },
  ];
  if (g.radial) {
    const [x, y] = [g.cx - corner.x, g.cy - corner.y];
    return new Gradient({
      type: 'radial',
      gradientUnits: 'pixels',
      coords: { x1: x, y1: y, r1: 0, x2: x, y2: y, r2: g.r },
      colorStops,
    });
  }
  return new Gradient({
    type: 'linear',
    gradientUnits: 'pixels',
    coords: { x1: g.x1 - corner.x, y1: g.y1 - corner.y, x2: g.x2 - corner.x, y2: g.y2 - corner.y },
    colorStops,
  });
}

/** The gradient in place of the paints: every fill, an ink stroke's colour (the object still in the local plane). */
function paintGradient(obj: FabricObject, layer: Layer) {
  const text = leaves(obj).find(o => o instanceof FabricText);
  const box = localBounds(layer, () => ({ w: text?.width ?? 0, h: text?.height ?? 0 }));
  if (!box || box.w <= 0 || box.h <= 0) return;
  for (const leaf of leaves(obj)) {
    const c = leaf.getCenterPoint();
    const corner = { x: c.x - leaf.width / 2, y: c.y - leaf.height / 2 };
    if (typeof leaf.fill === 'string' && leaf.fill) leaf.set({ fill: fabricGradient(layer, box, corner) });
    else if (layer.kind === 'ink' && typeof leaf.stroke === 'string' && leaf.stroke)
      leaf.set({ stroke: fabricGradient(layer, box, corner) });
  }
}

type Cached = ThisParameterType<FabricObject['drawCacheOnCanvas']>;

/** The object's cached picture drawn through a blur of `radius` canvas pixels. */
function blurPicture(obj: FabricObject, radius: number) {
  const draw = obj.drawCacheOnCanvas;
  obj.drawCacheOnCanvas = function (this: Cached, ctx: CanvasRenderingContext2D) {
    const zoom = (this.canvas?.viewportTransform[0] ?? 1) * this.getCanvasRetinaScaling();
    const before = ctx.filter;
    ctx.filter = `blur(${radius * zoom}px)`;
    draw.call(this, ctx);
    ctx.filter = before;
  };
}

/** The layer's effects on its object, just built in the layer's local plane (before it is placed; `centre`: where its
 *  centre falls in that plane); `built` back. */
export function applyEffects<T extends { obj: FabricObject; centre: Pt }>(built: T, layer: Layer): T {
  const obj = built.obj;
  if (!layer.effects.length) return built;
  if (effectOf(layer, 'gradient')) paintGradient(obj, layer);
  const grain = effectOf(layer, 'grain');
  if (grain) withGrain(obj, grain, built.centre);
  const shadow = effectOf(layer, 'shadow');
  if (shadow)
    obj.set({
      shadow: new Shadow({
        color: shadow.colour,
        blur: shadow.blur,
        offsetX: shadow.dx,
        offsetY: shadow.dy,
        affectStroke: true,
      }),
    });
  const blur = effectOf(layer, 'blur');
  if (blur && blur.radius > 0) blurPicture(obj, blur.radius);
  const glass = effectOf(layer, 'glass');
  if (glass) withGlass(obj, glass, faintestPaint(layer)); // last: drawn first, outside the blur
  return built;
}
