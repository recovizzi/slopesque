// The eraser's mask on Fabric (spec « Gomme en masque », design.md § 8): nothing is lost, the layer is drawn through
// its mask. Fabric does the composition: an object with a clip path is painted into its own canvas in memory (at the
// view's resolution, again when the zoom changes), then the clip path's layer is composed over it in
// `destination-in`. The clip path here is the mask itself: an opaque layer, each `erase` stroke's outline painted out
// of it (`destination-out`), each `restore` one painted back (`source-over`), in order, a soft edge (hardness below
// 1) as a blur. One object for every kind of layer — image, ink, shape, vector, text —, the interactive canvas and the
// off-screen renderer alike (exports and mixes show the mask); the text stays a text, the vector keeps its points.
import { FabricObject } from 'fabric';
import { maskOutline, type MaskStroke, type Pt } from '@slopesque/draw';

interface Outline {
  path: Path2D | null;
  /** The soft edge: a blur's length, local px. */
  feather: number;
}

const outlines = new WeakMap<MaskStroke, Outline>();

/** A mask stroke's outline (local plane), computed once per stroke object. */
function outlineOf(s: MaskStroke): Outline {
  let o = outlines.get(s);
  if (!o) {
    const m = maskOutline(s);
    o = { path: m.d ? new Path2D(m.d) : null, feather: m.feather };
    outlines.set(s, o);
  }
  return o;
}

/** A soft edge thinner than this (screen px) is drawn hard. */
const SOFT_MIN = 0.5;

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
    for (const s of this.strokes) {
      const o = outlineOf(s);
      if (!o.path) continue;
      ctx.globalCompositeOperation = s.op === 'erase' ? 'destination-out' : 'source-over';
      const blur = o.feather * screen;
      ctx.filter = blur >= SOFT_MIN ? `blur(${blur}px)` : 'none';
      ctx.fill(o.path);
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
