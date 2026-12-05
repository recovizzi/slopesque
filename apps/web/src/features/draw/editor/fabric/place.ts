// A layer's transform on its Fabric object, both ways. An object is built in its layer's local plane (as if the
// transform were the identity); `centre` is where the object's own centre falls in that plane (0, 0 for a shape, a
// text, an image; a vector's or an ink layer's paths need not be centred). Fabric's matrix with its origin at the
// centre (translate, rotate, scale, flip) is the model's `layerMatrix` (the same order), shifted by that centre.
import type { FabricObject } from 'fabric';
import { applyLinear, normaliseAngle, toCanvas, type Pt, type Transform } from '@slopesque/draw';

/** Puts an object where its layer's transform says. */
export function place(obj: FabricObject, t: Transform, centre: Pt) {
  const c = toCanvas(t, centre);
  obj.set({
    originX: 'center',
    originY: 'center',
    left: c.x,
    top: c.y,
    angle: t.rotation,
    scaleX: t.scaleX,
    scaleY: t.scaleY,
    flipX: t.flipX,
    flipY: t.flipY,
    skewX: 0,
    skewY: 0,
  });
  obj.setCoords();
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** The layer's transform as the object shows it now (after a gesture; in a multiple selection too: the object's
 *  whole matrix, its group's included). Its flips are the layer's (Fabric never flips by dragging here). */
export function readTransform(obj: FabricObject, t: Transform, centre: Pt): Transform {
  const [a, b, c, d, e, f] = obj.calcTransformMatrix();
  const fx = t.flipX ? -1 : 1;
  const fy = t.flipY ? -1 : 1;
  // without the flips: rotate · scale
  const [a1, b1, c1, d1] = [a * fx, b * fx, c * fy, d * fy];
  const scaleX = Math.hypot(a1, b1);
  const scaleY = scaleX ? (a1 * d1 - b1 * c1) / scaleX : 0;
  const rotation = normaliseAngle((Math.atan2(b1, a1) * 180) / Math.PI);
  const shift = applyLinear([a, b, c, d, 0, 0], centre);
  return {
    ...t,
    x: round(e - shift.x),
    y: round(f - shift.y),
    rotation: round(rotation),
    scaleX: round(scaleX),
    scaleY: round(Math.abs(scaleY)),
  };
}
