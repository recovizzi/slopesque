// The brush and its ink layers (spec « Pinceau et calque d'encre »): a stroke goes into the chosen ink layer, or —
// none chosen, the chosen one locked, or Shift held (`fresh`) — into a new ink layer just above the chosen layer (on
// top without one), refused beyond the profile's layers. An ink layer counts for one layer whatever its strokes, up to
// `limits.inkStrokes` (refused beyond). Every stroke stays an object of its layer: picked, moved, recoloured,
// removed (its layer goes with its last stroke). Points arrive in canvas pixels and are kept in the layer's local
// plane (through its inverse matrix; the size divided by the layer's scale); the layer stays centred on its content
// (`recentreInk`: its points shifted, its origin moved as much, nothing moves on the canvas).
import { newId } from '../ids.js';
import { makeInk } from '../layers.js';
import { layerBounds, localBounds } from '../geometry/bounds.js';
import { applyLinear, applyMatrix, invertMatrix, layerMatrix, transformAt } from '../geometry/matrix.js';
import { inkPolygon, polygonHit, shiftInkStroke } from '../geometry/outline.js';
import type { EditorProfile } from '../profile.js';
import type { DrawDocument, Id, InkLayer, InkStroke, Layer, MaskStroke, Pt, Rect, Rgba } from '../types.js';
import { addLayer } from './layers.js';
import { layerById, updateLayer, type OpResult } from './common.js';

/** A stroke as the brush gives it: points in canvas pixels, its size on the canvas. */
export interface NewInkStroke {
  pts: readonly number[];
  size: number;
  colour: Rgba;
  smoothing: number;
  thinning: number;
}

/** Where a stroke goes: the chosen layer (any kind, or none), and Shift held (a new ink layer). */
export interface InkTarget {
  layer: Id | null;
  fresh: boolean;
}

/** How much the layer scales lengths (the mean of its two axes): a brush size on the canvas is size / scale inside. */
export const layerScale = (l: Layer) => Math.sqrt(l.t.scaleX * l.t.scaleY);

/** Canvas points (x, y pairs) into the layer's local plane; non-finite pairs left out. */
export function localPoints(l: Layer, pts: readonly number[]): number[] {
  const inv = invertMatrix(layerMatrix(l.t));
  const out: number[] = [];
  for (let i = 0; i + 1 < pts.length; i += 2) {
    if (!Number.isFinite(pts[i]) || !Number.isFinite(pts[i + 1])) continue;
    const p = applyMatrix(inv, { x: pts[i], y: pts[i + 1] });
    out.push(p.x, p.y);
  }
  return out;
}

const shiftPts = (pts: readonly number[], c: Pt) => pts.map((v, i) => v - (i % 2 ? c.y : c.x));

/** The ink layer centred on its strokes' outlines: points (and mask) shifted, its origin moved as much on the canvas. */
export function recentreInk(l: InkLayer): InkLayer {
  const r = localBounds(l);
  if (!r) return l;
  const c = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  if (Math.abs(c.x) < 1e-9 && Math.abs(c.y) < 1e-9) return l;
  const d = applyLinear(layerMatrix(l.t), c);
  return {
    ...l,
    t: { ...l.t, x: l.t.x + d.x, y: l.t.y + d.y },
    strokes: l.strokes.map(s => shiftInkStroke(s, -c.x, -c.y)),
    mask: l.mask.map((m: MaskStroke) => ({ ...m, pts: shiftPts(m.pts, c) })),
  };
}

const finite = (n: number, fallback: number) => (Number.isFinite(n) ? n : fallback);

function strokeIn(l: Layer, s: NewInkStroke): InkStroke | null {
  const pts = localPoints(l, s.pts);
  if (!pts.length) return null;
  return {
    id: newId(),
    pts,
    size: Math.max(1e-3, finite(s.size, 1) / layerScale(l)),
    colour: s.colour,
    smoothing: Math.max(0, Math.min(1, finite(s.smoothing, 0.5))),
    thinning: Math.max(-1, Math.min(1, finite(s.thinning, 0))),
  };
}

const strokesRefused = (profile: EditorProfile, count: number) =>
  ({ ok: false, refusal: { kind: 'inkStrokes', limit: profile.limits.inkStrokes, count } }) as const;

/** A brush stroke added (see the head comment); `layer` and `stroke`: where it went (null, the document unchanged,
 *  for a stroke without a finite point). */
export function addInkStroke(
  doc: DrawDocument,
  s: NewInkStroke,
  into: InkTarget,
  profile: EditorProfile,
): OpResult<{ layer: Id | null; stroke: Id | null }> {
  const chosen = into.layer === null ? undefined : layerById(doc, into.layer);
  if (chosen?.kind === 'ink' && !chosen.locked && !into.fresh) {
    if (chosen.strokes.length >= profile.limits.inkStrokes) return strokesRefused(profile, chosen.strokes.length);
    const stroke = strokeIn(chosen, s);
    if (!stroke) return { ok: true, doc, layer: null, stroke: null };
    const next = updateLayer(doc, chosen.id, () => recentreInk({ ...chosen, strokes: [...chosen.strokes, stroke] }));
    return { ok: true, doc: next, layer: chosen.id, stroke: stroke.id };
  }
  const fresh = makeInk(doc, transformAt(0, 0));
  const stroke = strokeIn(fresh, s);
  if (!stroke) return { ok: true, doc, layer: null, stroke: null };
  if (profile.limits.inkStrokes < 1) return strokesRefused(profile, 0);
  const layer = recentreInk({ ...fresh, strokes: [stroke] });
  const at = chosen ? doc.layers.indexOf(chosen) + 1 : doc.layers.length;
  const r = addLayer(doc, layer, profile, at);
  return r.ok ? { ok: true, doc: r.doc, layer: layer.id, stroke: stroke.id } : r;
}

/** One stroke of an unlocked ink layer through `f` (null: removed; the layer goes with its last stroke). */
function editStroke(doc: DrawDocument, id: Id, stroke: Id, f: (s: InkStroke, l: InkLayer) => InkStroke | null) {
  const l = layerById(doc, id);
  if (l?.kind !== 'ink' || l.locked) return doc;
  const i = l.strokes.findIndex(s => s.id === stroke);
  if (i < 0) return doc;
  const next = f(l.strokes[i], l);
  if (next === l.strokes[i]) return doc;
  const strokes = next ? l.strokes.map((s, k) => (k === i ? next : s)) : l.strokes.filter((_, k) => k !== i);
  if (!strokes.length) return { ...doc, layers: doc.layers.filter(x => x.id !== id) };
  return updateLayer(doc, id, () => recentreInk({ ...l, strokes }));
}

/** A stroke removed (Suppr on a stroke). */
export const removeInkStroke = (doc: DrawDocument, id: Id, stroke: Id) => editStroke(doc, id, stroke, () => null);

/** A stroke moved by (dx, dy) canvas pixels. */
export const moveInkStroke = (doc: DrawDocument, id: Id, stroke: Id, dx: number, dy: number) =>
  !Number.isFinite(dx) || !Number.isFinite(dy) || (!dx && !dy)
    ? doc
    : editStroke(doc, id, stroke, (s, l) => {
        const d = applyLinear(invertMatrix(layerMatrix(l.t)), { x: dx, y: dy });
        return shiftInkStroke(s, d.x, d.y);
      });

/** A stroke in another colour. */
export const recolourInkStroke = (doc: DrawDocument, id: Id, stroke: Id, colour: Rgba) =>
  editStroke(doc, id, stroke, s => (s.colour === colour ? s : { ...s, colour }));

/** The topmost stroke of an ink layer under a canvas point (`tolerance` canvas pixels around its outline). */
export function inkStrokeAt(l: InkLayer, p: Pt, tolerance = 4): Id | null {
  const local = applyMatrix(invertMatrix(layerMatrix(l.t)), p);
  const tol = tolerance / layerScale(l);
  for (let i = l.strokes.length - 1; i >= 0; i--)
    if (polygonHit(inkPolygon(l.strokes[i]), local, tol)) return l.strokes[i].id;
  return null;
}

/** One stroke's box on the canvas (its outline's; null: unknown stroke or no outline). */
export function inkStrokeBounds(l: InkLayer, stroke: Id): Rect | null {
  const s = l.strokes.find(x => x.id === stroke);
  return s ? layerBounds({ ...l, strokes: [s] }) : null;
}
