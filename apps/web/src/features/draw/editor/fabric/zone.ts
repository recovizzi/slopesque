// A blurring zone on Fabric (spec « Flouter une zone », design.md § 8): it changes nothing, it shows what is already
// painted under it — the board and the layers below, on the interactive canvas as in the off-screen renderer —,
// copied from the canvas being drawn, blurred or pixelated, cut to its shape (a rectangle, an ellipse). Its amount
// is in document px: a blur's radius, a pixel's side; the copy is taken at the canvas' own resolution (the view's
// zoom, the screen's density), so it stays sharp where it is sharp. It never has a cache of its own (a cache would
// hide the canvas under it), so it carries no mask.
import { FabricObject } from 'fabric';
import type { ZoneLayer } from '@slopesque/draw';

export type ZoneLook = Pick<ZoneLayer, 'shape' | 'w' | 'h' | 'mode' | 'amount'>;

/** The device box of a w × h picture (its top left corner at the origin) through a transform, grown by `pad`, cut to
 *  the canvas (glass.ts reads under a layer's picture the same way). */
export function deviceBox(m: DOMMatrix, w: number, h: number, pad: number, canvas: { width: number; height: number }) {
  const pts = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ].map(([x, y]) => m.transformPoint({ x, y }));
  const x0 = Math.max(0, Math.floor(Math.min(...pts.map(p => p.x)) - pad));
  const y0 = Math.max(0, Math.floor(Math.min(...pts.map(p => p.y)) - pad));
  const x1 = Math.min(canvas.width, Math.ceil(Math.max(...pts.map(p => p.x)) + pad));
  const y1 = Math.min(canvas.height, Math.ceil(Math.max(...pts.map(p => p.y)) + pad));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** What is painted in the box, blurred or pixelated (null: nothing to copy). */
function processed(
  source: CanvasImageSource,
  box: { x: number; y: number; w: number; h: number },
  z: ZoneLook,
  k: number,
) {
  const out = new OffscreenCanvas(box.w, box.h);
  const ctx = out.getContext('2d');
  if (!ctx) return null;
  if (z.mode === 'blur') {
    ctx.filter = `blur(${z.amount * k}px)`;
    ctx.drawImage(source, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
    return out;
  }
  const cell = Math.max(1, z.amount * k);
  const small = new OffscreenCanvas(Math.max(1, Math.ceil(box.w / cell)), Math.max(1, Math.ceil(box.h / cell)));
  const sctx = small.getContext('2d');
  if (!sctx) return null;
  sctx.imageSmoothingQuality = 'medium';
  sctx.drawImage(source, box.x, box.y, box.w, box.h, 0, 0, small.width, small.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, box.w, box.h);
  return out;
}

export class ZoneObject extends FabricObject {
  private readonly zone: ZoneLook;

  constructor(zone: ZoneLook) {
    super({ width: zone.w, height: zone.h, fill: null, stroke: null, strokeWidth: 0, objectCaching: false });
    this.zone = zone;
  }

  /** Never on a cache: it reads the canvas it is drawn on. */
  override shouldCache() {
    this.ownCaching = false;
    return false;
  }

  override _render(ctx: CanvasRenderingContext2D) {
    const z = this.zone;
    const m = ctx.getTransform();
    const k = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
    if (!k || z.w <= 0 || z.h <= 0) return;
    // a blur reads around the zone too, so its edge is not faded by the empty outside
    const pad = z.mode === 'blur' ? 2 * z.amount * k : 0;
    const box = deviceBox(m.translate(-z.w / 2, -z.h / 2), z.w, z.h, pad, ctx.canvas);
    if (box.w < 1 || box.h < 1) return;
    const picture = processed(ctx.canvas, box, z, k);
    if (!picture) return;
    ctx.save();
    ctx.beginPath();
    if (z.shape === 'ellipse') ctx.ellipse(0, 0, z.w / 2, z.h / 2, 0, 0, 2 * Math.PI);
    else ctx.rect(-z.w / 2, -z.h / 2, z.w, z.h);
    ctx.clip();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(picture, box.x, box.y);
    ctx.restore();
  }
}
