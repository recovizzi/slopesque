// The fixes the print check proposes (spec F-097), pure operations on the page's drawing that its host applies through
// the editor's handle (`apply(doc => applyPrintFix(doc, alert, zones))`: one undo step). Each one measures the layer
// again on the drawing it is given (the alert may be a moment old), and keeps a locked layer as it is — but the page's
// background (check.ts `fixesLocked`), fixed as any picture is, then locked again.
//   extend-bleed  the layer grows until it reaches the drawing's edge on every short edge (its other edges stay): in
//                 its own proportions when its ratio is locked, it is an image, a text, or it is turned; else along
//                 each axis apart
//   into-safe     the layer moved into the safety zone, made smaller (in its proportions) when it is bigger than it
//   shrink-image  the layer made smaller around its centre until its image is printed at 300 dpi
import { setLocked, setTransform, type DrawDocument, type DrawRect, type Layer } from '../draw-seam.js';
import { fixesLocked, GOOD_DPI, shortSides, type PrintAlert } from './check.js';
import { boxOf, imageDpi } from './measure.js';
import type { PrintZones, Side } from './zones.js';

/** The layer scaled by (kx, ky) around its origin and moved so that its box lands at `to` (its x and y). */
function scaledTo(doc: DrawDocument, l: Layer, b: DrawRect, kx: number, ky: number, to: { x: number; y: number }) {
  const { t } = l;
  // the box scales around the layer's origin; then the whole layer moves so its corner lands at `to`
  const x = to.x - (t.x + kx * (b.x - t.x));
  const y = to.y - (t.y + ky * (b.y - t.y));
  const turned = Math.abs(Math.round(t.rotation / 90) % 2) === 1;
  const [sx, sy] = turned ? [ky, kx] : [kx, ky];
  return setTransform(doc, l.id, { x: t.x + x, y: t.y + y, scaleX: t.scaleX * sx, scaleY: t.scaleY * sy });
}

/** Along one axis: the new start and size for a span [lo, lo + size] that must reach 0 (`toLo`) and/or `end`
 *  (`toHi`), at least `size` long. */
function span(lo: number, size: number, end: number, toLo: boolean, toHi: boolean, need: number) {
  const hi = lo + size;
  if (toLo && !toHi) return hi - need;
  if (toHi && !toLo) return lo;
  if (toLo && toHi) return Math.min(0, Math.max(end - need, lo + size / 2 - need / 2));
  return lo + size / 2 - need / 2;
}

function extendToBleed(doc: DrawDocument, l: Layer, z: PrintZones): DrawDocument {
  const b = boxOf(doc, l);
  if (!b || b.w <= 0 || b.h <= 0) return doc;
  const sides = new Set<Side>(shortSides(b, z));
  if (!sides.size) return doc;
  const { w: W, h: H } = z.surface;
  const has = (s: Side) => sides.has(s);
  const needW = has('left') && has('right') ? W : has('left') ? b.x + b.w : has('right') ? W - b.x : b.w;
  const needH = has('top') && has('bottom') ? H : has('top') ? b.y + b.h : has('bottom') ? H - b.y : b.h;
  const straight = Math.abs(l.t.rotation % 90) < 1e-9;
  const uniform = l.t.lockRatio || !straight || ['image', 'text', 'rich', 'frames', 'comp'].includes(l.kind);
  const k = Math.max(needW / b.w, needH / b.h);
  const [kx, ky] = uniform ? [k, k] : [needW / b.w, needH / b.h];
  const x = span(b.x, b.w, W, has('left'), has('right'), b.w * kx);
  const y = span(b.y, b.h, H, has('top'), has('bottom'), b.h * ky);
  return scaledTo(doc, l, b, kx, ky, { x, y });
}

function intoSafe(doc: DrawDocument, l: Layer, z: PrintZones): DrawDocument {
  const b = boxOf(doc, l);
  if (!b || b.w <= 0 || b.h <= 0) return doc;
  const s = z.safe;
  const k = Math.min(1, s.w / b.w, s.h / b.h);
  const w = b.w * k;
  const h = b.h * k;
  const ox = l.t.x + k * (b.x - l.t.x);
  const oy = l.t.y + k * (b.y - l.t.y);
  const x = Math.min(Math.max(ox, s.x), s.x + s.w - w);
  const y = Math.min(Math.max(oy, s.y), s.y + s.h - h);
  return scaledTo(doc, l, b, k, k, { x, y });
}

function shrinkImage(doc: DrawDocument, l: Layer): DrawDocument {
  const dpi = imageDpi(doc, l);
  if (dpi === null || dpi >= GOOD_DPI) return doc;
  const k = dpi / GOOD_DPI;
  return setTransform(doc, l.id, { scaleX: l.t.scaleX * k, scaleY: l.t.scaleY * k });
}

function fixOf(doc: DrawDocument, l: Layer, alert: PrintAlert, zones: PrintZones): DrawDocument {
  if (alert.fix === 'extend-bleed') return extendToBleed(doc, l, zones);
  if (alert.fix === 'into-safe') return intoSafe(doc, l, zones);
  return shrinkImage(doc, l);
}

/** The drawing with the alert's fix applied (the same drawing when it has none, or nothing is to change). */
export function applyPrintFix(doc: DrawDocument, alert: PrintAlert, zones: PrintZones): DrawDocument {
  const l = doc.layers.find(x => x.id === alert.layerIds[0]);
  if (!l || !alert.fix || (l.locked && !fixesLocked(l))) return doc;
  if (!l.locked) return fixOf(doc, l, alert, zones);
  const open = setLocked(doc, l.id, false);
  const fixed = fixOf(open, { ...l, locked: false }, alert, zones);
  return fixed === open ? doc : setLocked(fixed, l.id, true);
}
