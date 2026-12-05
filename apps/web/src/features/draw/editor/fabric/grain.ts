// The « Grain » effect on Fabric (spec « Couleur avancée et effets », proposal default 27): a fixed noise laid over
// the layer's picture inside its shape — painted `source-atop` into the object's own cache, after its mask, so the
// layer's opacity everywhere stays its own (the grain never paints where the layer does not) —, monochrome (white or
// black specks), the same at every render: one tile of the model's seeded noise (`grainNoise`), repeated, anchored
// in the layer's plane (it moves, turns and grows with the layer), a grain `size` local px wide, drawn without
// smoothing, at `amount`. The same object on screen and in the renderer: exports, thumbnails and Mixer (which bakes
// it) show the very same grain.
import type { FabricObject } from 'fabric';
import { GRAIN_TILE, grainNoise, type Effect, type Pt } from '@slopesque/draw';

export type GrainEffect = Extract<Effect, { kind: 'grain' }>;

let tile: OffscreenCanvas | null | undefined;

/** The noise's tile, made once (null: no canvas here). */
export function grainTile(): OffscreenCanvas | null {
  if (tile !== undefined) return tile;
  tile = typeof OffscreenCanvas === 'undefined' ? null : new OffscreenCanvas(GRAIN_TILE, GRAIN_TILE);
  tile?.getContext('2d')?.putImageData(new ImageData(grainNoise(), GRAIN_TILE, GRAIN_TILE), 0, 0);
  return tile;
}

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** The grain over what the context holds, inside it (its alpha kept). The context is in the object's plane, whose
 *  centre is at `centre` in the layer's plane; the whole canvas is covered. */
export function paintGrain(ctx: Context, e: GrainEffect, centre: Pt) {
  const source = grainTile();
  const pattern = source && ctx.createPattern(source, 'repeat');
  if (!pattern || e.amount <= 0) return;
  pattern.setTransform(new DOMMatrix().translate(-centre.x, -centre.y).scale(e.size));
  const inv = ctx.getTransform().inverse();
  const corners = [
    [0, 0],
    [ctx.canvas.width, 0],
    [0, ctx.canvas.height],
    [ctx.canvas.width, ctx.canvas.height],
  ].map(([x, y]) => inv.transformPoint({ x, y }));
  const xs = corners.map(p => p.x);
  const ys = corners.map(p => p.y);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = e.amount;
  ctx.imageSmoothingEnabled = false;
  ctx.filter = 'none';
  ctx.fillStyle = pattern;
  ctx.fillRect(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  ctx.restore();
}

/** The object drawn with its grain, in a cache of its own (even inside a group: the grain needs it). */
export function withGrain(obj: FabricObject, e: GrainEffect, centre: Pt) {
  const draw = obj.drawObject;
  obj.needsItsOwnCache = () => true;
  obj.drawObject = function (this: FabricObject, ctx, forClipping, context) {
    draw.call(this, ctx, forClipping, context);
    // only into its cache (`context` describes it): over a canvas it would paint on what is under the object
    if (!forClipping && 'width' in context) paintGrain(ctx, e, centre);
  };
}
