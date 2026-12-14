// The bucket (spec « Pot, pipette, toile, zone floue »): the primary colour inside what it touches — a shape, a piece
// of a vector, a text, an ink stroke — or on the canvas' background when it touches nothing. No flood fill in a
// picture: an image (or an animated layer) under the pointer takes nothing, and neither does a locked layer. A
// blurring zone lets the bucket through (it only shows what is under it). Hits are exact: a point inside a closed
// path (its fill rule), or near an open one's line; a text by its box; an ink stroke by its outline.
import { localBounds, type CanvasSize } from '../geometry/bounds.js';
import { cubicAt, segments } from '../geometry/bezier.js';
import { applyMatrix, invertMatrix, layerMatrix, layerScale } from '../geometry/matrix.js';
import { shapeSubpaths } from '../geometry/shape-path.js';
import type { DrawDocument, Id, Layer, Paint, Path, Pt, Rgba, Subpath } from '../types.js';
import { setBackground } from './canvas.js';
import { updateLayer } from '../layer-update.js';
import { inkStrokeAt, recolourInkStroke } from './ink.js';

/** What the bucket touches at a point: a part of a layer, the background, or something it does not fill. */
export type BucketTarget =
  | { kind: 'fill' | 'stroke'; layer: Id; item: number }
  | { kind: 'ink'; layer: Id; stroke: Id }
  | { kind: 'background' }
  | { kind: 'none' };

/** A curve's steps when a subpath is flattened to test a point. */
const STEPS = 16;
/** How near an open line the pointer must be (canvas px, besides half its width). */
const REACH = 3;

/** A subpath as a polyline (its closing segment included when closed). */
function flatten(sub: Subpath): Pt[] {
  const out: Pt[] = sub.nodes.length ? [sub.nodes[0].p] : [];
  for (const s of segments(sub)) {
    if (s.line) out.push(s.p3);
    else for (let i = 1; i <= STEPS; i++) out.push(cubicAt(s, i / STEPS));
  }
  return out;
}

/** The winding number of a closed polyline around p. */
function winding(poly: readonly Pt[], p: Pt): number {
  let w = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const cross = (b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y);
    if (a.y <= p.y) {
      if (b.y > p.y && cross > 0) w++;
    } else if (b.y <= p.y && cross < 0) w--;
  }
  return w;
}

function segmentDistance(a: Pt, b: Pt, p: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
  return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
}

/** The point is inside the subpaths (as a fill paints them: open ones closed, by the rule). */
function insideSubpaths(subs: readonly Subpath[], rule: Path['rule'], p: Pt): boolean {
  const w = subs.reduce((n, s) => n + (s.nodes.length > 2 ? winding(flatten(s), p) : 0), 0);
  return rule === 'evenodd' ? w % 2 !== 0 : w !== 0;
}

/** The point is within `reach` of the subpaths' lines. */
function nearSubpaths(subs: readonly Subpath[], p: Pt, reach: number): boolean {
  return subs.some(s => {
    const poly = flatten(s);
    for (let i = 1; i < poly.length; i++) if (segmentDistance(poly[i - 1], poly[i], p) <= reach) return true;
    return poly.length === 1 && Math.hypot(poly[0].x - p.x, poly[0].y - p.y) <= reach;
  });
}

/** Whether the bucket fills a path's inside or recolours its line, at a local point (null: not touched). */
function pathPart(
  subs: readonly Subpath[],
  fill: Rgba | null,
  stroke: Path['stroke'],
  rule: Path['rule'],
  p: Pt,
  k: number,
) {
  const closed = subs.some(s => s.closed);
  const reach = REACH / k + (stroke ? stroke.width / 2 : 0);
  if ((closed || fill) && (insideSubpaths(subs, rule, p) || (stroke && nearSubpaths(subs, p, reach)))) return 'fill';
  if (stroke && nearSubpaths(subs, p, reach)) return 'stroke';
  return null;
}

function inBox(l: Layer, p: Pt, canvas?: CanvasSize): boolean {
  const r = localBounds(l, undefined, canvas);
  return !!r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

/** The layer's part at a canvas point (null: the point is not on it). */
function layerTarget(l: Layer, at: Pt, canvas: CanvasSize): BucketTarget | null {
  const p = applyMatrix(invertMatrix(layerMatrix(l.t)), at);
  const k = layerScale(l) || 1;
  switch (l.kind) {
    case 'shape': {
      const part = pathPart(shapeSubpaths(l), l.fill, l.stroke, 'nonzero', p, k);
      return part && { kind: part, layer: l.id, item: 0 };
    }
    case 'vector':
      for (let i = l.items.length - 1; i >= 0; i--) {
        const it = l.items[i];
        const part = pathPart(it.subpaths, it.fill, it.stroke, it.rule, p, k);
        if (part) return { kind: part, layer: l.id, item: i };
      }
      return null;
    case 'text':
      return inBox(l, p) ? { kind: 'fill', layer: l.id, item: 0 } : null;
    case 'ink': {
      const stroke = inkStrokeAt(l, at);
      return stroke ? { kind: 'ink', layer: l.id, stroke } : null;
    }
    case 'image':
    case 'frames':
    case 'rich':
      return inBox(l, p) ? { kind: 'none' } : null;
    case 'comp':
      return inBox(l, p, canvas) ? { kind: 'none' } : null;
    case 'zone':
      return null;
  }
}

/** What the bucket touches at a canvas point: the topmost visible layer there, else the background. */
export function bucketTarget(doc: DrawDocument, at: Pt): BucketTarget {
  for (let i = doc.layers.length - 1; i >= 0; i--) {
    const l = doc.layers[i];
    if (l.hidden) continue;
    const t = layerTarget(l, at, doc.canvas);
    if (t) return l.locked ? { kind: 'none' } : t;
  }
  return { kind: 'background' };
}

/** The bucket at a canvas point, in this colour (the same document when it fills nothing or nothing changes).
 *  « Aucune » (null) empties the inside of a shape or a vector (its line stays), makes the background transparent, and
 *  leaves a text and an ink stroke, which need an ink, alone. */
export function bucketFill(doc: DrawDocument, at: Pt, colour: Paint): DrawDocument {
  const t = bucketTarget(doc, at);
  switch (t.kind) {
    case 'none':
      return doc;
    case 'background':
      return setBackground(doc, colour);
    case 'ink':
      return colour === null ? doc : recolourInkStroke(doc, t.layer, t.stroke, colour);
    case 'fill':
    case 'stroke':
      return updateLayer(doc, t.layer, l => paint(l, t.kind, t.item, colour));
  }
}

/** A layer's fill (or line) in this colour; the same layer when it already is. */
function paint(l: Layer, part: 'fill' | 'stroke', item: number, colour: Paint): Layer {
  // a line is never taken away by the bucket
  if (part === 'stroke') return colour === null ? l : paintLine(l, item, colour);
  switch (l.kind) {
    case 'shape':
      return l.fill === colour ? l : { ...l, fill: colour };
    case 'text': // an ink: « Aucune » leaves it
      return colour === null || l.fill === colour ? l : { ...l, fill: colour };
    case 'vector': {
      const it = l.items[item];
      if (!it) return l;
      const next = it.fill === colour ? it : { ...it, fill: colour };
      return next === it ? l : { ...l, items: l.items.map((x, i) => (i === item ? next : x)) };
    }
    default:
      return l;
  }
}

/** A shape's or a vector piece's line in this colour (the same layer when it has none or already is). */
function paintLine(l: Layer, item: number, colour: Rgba): Layer {
  const line = <P extends { stroke: Path['stroke'] }>(p: P): P =>
    !p.stroke || p.stroke.paint === colour ? p : { ...p, stroke: { ...p.stroke, paint: colour } };
  if (l.kind === 'shape') return line(l);
  if (l.kind !== 'vector' || !l.items[item]) return l;
  const it = line(l.items[item]);
  return it === l.items[item] ? l : { ...l, items: l.items.map((x, i) => (i === item ? it : x)) };
}
