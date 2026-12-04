// The geometry of the V1 effects (spec « Couleur avancée et effets »), shared by the engine, the mixing and the SVG:
// how far a layer's effects paint outside its box (a shadow's offset and blur, a blur's spread), and the line or the
// circle of a gradient over a box (its angle in degrees, 0: left to right, 90: top to bottom; radial: from the
// centre to the farthest corner).
import type { Effect, Layer, Rect } from '../types.js';
import { layerMatrix } from './matrix.js';
import { maxScale } from './bounds.js';

/** The spread of a Gaussian blur, in standard deviations (beyond: invisible). */
const SPREAD = 3;

/** A shadow's blur (Fabric's, a canvas `shadowBlur`) as a Gaussian standard deviation. */
export const shadowDeviation = (blur: number) => blur / 2;

/** How far (canvas pixels, at most, on any side) the layer's effects paint outside its box. */
export function effectPad(layer: Pick<Layer, 'effects' | 't'>): number {
  const k = maxScale(layerMatrix(layer.t));
  let pad = 0;
  for (const e of layer.effects) {
    if (e.kind === 'shadow')
      pad = Math.max(pad, (Math.abs(e.dx) + Math.abs(e.dy) + SPREAD * shadowDeviation(e.blur)) * k);
    else if (e.kind === 'blur') pad += SPREAD * e.radius * Math.max(1, k);
  }
  return pad;
}

export type GradientGeometry =
  | { radial: false; x1: number; y1: number; x2: number; y2: number }
  | { radial: true; cx: number; cy: number; r: number };

/** A gradient over a box (the layer's local box): a line through its centre at the angle, long enough for its
 *  corners to be at the ends' colours; radial: a circle from its centre to its farthest corner. */
export function gradientGeometry(e: Extract<Effect, { kind: 'gradient' }>, box: Rect): GradientGeometry {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  if (e.radial) return { radial: true, cx, cy, r: Math.hypot(box.w, box.h) / 2 };
  const a = (e.angle * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const half = (Math.abs(box.w * cos) + Math.abs(box.h * sin)) / 2;
  return { radial: false, x1: cx - cos * half, y1: cy - sin * half, x2: cx + cos * half, y2: cy + sin * half };
}
