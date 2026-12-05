// The eraser's mask on Fabric (spec « Gomme en masque », design.md § 8): nothing is lost, the layer is drawn through
// its mask. Fabric does the composition: an object with a clip path is painted into its own canvas in memory (at the
// view's resolution, again when the zoom changes), then the clip path's layer is composed over it in
// `destination-in`. The clip path here is the mask itself: an opaque layer, painted by the model's steps
// (`maskSteps`): erase strokes painted out of it (`destination-out`) — the restore strokes after them cut out of them
// first, in a scratch canvas, hard and widened by a device pixel (their anti-aliased edges must not leave a sliver),
// then blurred by their soft edge (hardness below 1) —, restore strokes painted back (`source-over`) with their own
// soft edge. So « Restaurer » over a whole erased area gives it back exactly. One object for every kind of layer —
// image, ink, shape, vector, text —, the interactive canvas and the off-screen renderer alike (exports and mixes show
// the mask); the text stays a text, the vector keeps its points.
import { FabricObject } from 'fabric';
import { maskFeather, maskOutline, maskSteps, type MaskStroke, type Pt } from '@slopesque/draw';

const outlines = new WeakMap<MaskStroke, Path2D | null>();

/** A mask stroke's outline (local plane), computed once per stroke object. */
function outlineOf(s: MaskStroke): Path2D | null {
  let o = outlines.get(s);
  if (o === undefined) {
    const d = maskOutline(s).d;
    o = d ? new Path2D(d) : null;
    outlines.set(s, o);
  }
  return o;
}

/** A soft edge thinner than this (screen px) is drawn hard. */
const SOFT_MIN = 0.5;
/** How far (device px, on each side) a restore stroke's cut reaches beyond its outline: over the anti-aliased edges. */
const CUT_REACH = 1;

let scratch: OffscreenCanvas | null = null;

/** A cleared scratch canvas of this size (one, reused: the mask is painted at once). */
function scratchContext(width: number, height: number) {
  if (!scratch || scratch.width !== width || scratch.height !== height) scratch = new OffscreenCanvas(width, height);
  const c = scratch.getContext('2d');
  c?.clearRect(0, 0, width, height);
  return c;
}

/** Fills each stroke's outline (the context in the local plane). */
function fillOutlines(ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D, strokes: MaskStroke[]) {
  for (const s of strokes) {
    const path = outlineOf(s);
    if (path) ctx.fill(path);
  }
}

/** Erase strokes with the restore strokes after them cut out (hard, widened), on the scratch canvas (null: none). */
function cutOut(ctx: CanvasRenderingContext2D, strokes: MaskStroke[], cuts: MaskStroke[], screen: number) {
  const c = scratchContext(ctx.canvas.width, ctx.canvas.height);
  if (!c) return null;
  c.setTransform(ctx.getTransform());
  fillOutlines(c, strokes);
  c.globalCompositeOperation = 'destination-out';
  c.lineWidth = (2 * CUT_REACH) / screen;
  c.lineJoin = 'round';
  for (const s of cuts) {
    const path = outlineOf(s);
    if (!path) continue;
    c.fill(path);
    c.stroke(path);
  }
  c.globalCompositeOperation = 'source-over';
  return c.canvas;
}

/** The mask as a clip path: its origin is the masked object's centre (`centre`, in the layer's local plane). */
class MaskClip extends FabricObject {
  private readonly strokes: readonly MaskStroke[];
  private readonly at: Pt;

  constructor(strokes: readonly MaskStroke[], centre: Pt) {
    super({ left: 0, top: 0, width: 0, height: 0, originX: 'center', originY: 'center', objectCaching: false });
    this.strokes = strokes;
    this.at = centre;
  }

  /** Painted by Fabric on the clip layer (black, opaque): the whole layer, then the strokes in or out of it. */
  override _render(ctx: CanvasRenderingContext2D) {
    const m = ctx.getTransform();
    const screen = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
    ctx.save();
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
    ctx.translate(-this.at.x, -this.at.y);
    for (const step of maskSteps(this.strokes)) {
      const [strokes, feather] =
        step.op === 'erase' ? [step.strokes, step.feather] : [[step.stroke], maskFeather(step.stroke)];
      const blur = feather * screen;
      ctx.filter = blur >= SOFT_MIN ? `blur(${blur}px)` : 'none';
      ctx.globalCompositeOperation = step.op === 'erase' ? 'destination-out' : 'source-over';
      const cut = step.op === 'erase' && step.cuts.length ? cutOut(ctx, strokes, step.cuts, screen) : null;
      if (!cut) {
        fillOutlines(ctx, strokes);
        continue;
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(cut, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }
}

/** The object drawn through its layer's mask (none: as it is). `centre`: where the object's centre falls in the
 *  layer's local plane (build.ts). */
export function withMask<T extends FabricObject>(obj: T, mask: readonly MaskStroke[], centre: Pt): T {
  if (mask.length) obj.set({ clipPath: new MaskClip(mask, centre) });
  return obj;
}
