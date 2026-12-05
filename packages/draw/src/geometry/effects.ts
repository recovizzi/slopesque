// The geometry of the V1 effects (spec « Couleur avancée et effets »), shared by the engine, the mixing and the SVG:
// how far a layer's effects paint outside its box (a shadow's offset and blur, a blur's spread), the line or the
// circle of a gradient over a box (its angle in degrees, 0: left to right, 90: top to bottom; radial: from the
// centre to the farthest corner), the faintest of a layer's paints (where the glass blurs whole), and the grain's
// noise (one tile, the same everywhere).
import { colourParts } from '../colour.js';
import type { Effect, Layer, Rect, Rgba } from '../types.js';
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

/** The paints of a layer (fills, outlines, ink, a gradient's ends), transparent ones included. */
function paints(l: Layer): (Rgba | null | undefined)[] {
  const ends = l.effects.flatMap(e => (e.kind === 'gradient' ? [e.from, e.to] : []));
  switch (l.kind) {
    case 'shape':
    case 'text':
      return [l.fill, l.stroke && l.stroke.width > 0 ? l.stroke.paint : null, ...ends];
    case 'vector':
      return [...l.items.flatMap(p => [p.fill, p.stroke && p.stroke.width > 0 ? p.stroke.paint : null]), ...ends];
    case 'ink':
      return [...l.strokes.map(s => s.colour), ...ends];
    default:
      return [];
  }
}

/** The opacity (0–1) of the faintest paint the layer shows (1 when it has none): wherever the layer paints, its
 *  picture is at least that opaque — the glass under it covers there whole (its picture's opacity divided by it). */
export function faintestPaint(l: Layer): number {
  const alphas = paints(l)
    .flatMap(c => (c ? [colourParts(c).a] : []))
    .filter(a => a > 0);
  return alphas.length ? Math.min(...alphas) : 1;
}

/** The grain's tile side (grains): its repetition is not seen. */
export const GRAIN_TILE = 128;
const GRAIN_SEED = 0x5eed;

/** A small seeded generator (mulberry32): the same numbers at every run. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The grain's noise, RGBA rows of a GRAIN_TILE square, always the same: each grain white or black, as opaque as it
 *  is far from the middle grey (monochrome; laid over the layer at the grain's amount). */
export function grainNoise(): Uint8ClampedArray<ArrayBuffer> {
  const next = seeded(GRAIN_SEED);
  const data = new Uint8ClampedArray(GRAIN_TILE * GRAIN_TILE * 4);
  for (let i = 0; i < data.length; i += 4) {
    const v = next() * 2 - 1;
    const c = v > 0 ? 255 : 0;
    data[i] = c;
    data[i + 1] = c;
    data[i + 2] = c;
    data[i + 3] = Math.round(Math.abs(v) * 255);
  }
  return data;
}
