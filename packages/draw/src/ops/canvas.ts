// The canvas and the view kept with the project: the grid and the guides, the background, the format (« Toile et
// format »: the content anchored at the centre), and the growth of « Libre » when the content goes past an edge. The
// canvas is the document's, shared by every level: a change of its size shifts the whole tree (every level's plane is
// the canvas), so these work on the root document, never through a level's view (levels/lens.ts).
import { formatSize, fitSide, FORMATS, type Size } from '../formats.js';
import { shownBounds } from '../anim/shown-bounds.js';
import { estimateText, type TextMeasure } from '../geometry/bounds.js';
import { growFree } from '../geometry/fit.js';
import { applyLinear, layerMatrix } from '../geometry/matrix.js';
import { treeLayers, updateTree } from '../levels/tree.js';
import type { EditorProfile } from '../profile.js';
import type { DrawDocument, FormatKey, Layer, Pt, Rgba, Transform, View } from '../types.js';

/** Part of the view (grid: off / hidden / visible, its step, the smart guides). */
export function setView(doc: DrawDocument, patch: Partial<View>): DrawDocument {
  const view = { ...doc.view, ...patch };
  const same = view.grid === doc.view.grid && view.step === doc.view.step && view.guides === doc.view.guides;
  return same ? doc : { ...doc, view };
}

/** The canvas' background (null: transparent). */
export const setBackground = (doc: DrawDocument, background: Rgba | null) =>
  doc.canvas.background === background ? doc : { ...doc, canvas: { ...doc.canvas, background } };

/** A transform moved so that what it places moves by `d`: a layer's by `d`; a composition's — whose origin is the
 *  canvas' centre, moved by `dc` — by `d` less its own linear part applied to `d − dc` (a neutral one: by `dc`). */
function moved(t: Transform, comp: boolean, d: Pt, dc: Pt): Transform {
  const a = comp ? applyLinear(layerMatrix(t), { x: d.x - dc.x, y: d.y - dc.y }) : { x: 0, y: 0 };
  return { ...t, x: t.x + d.x - a.x, y: t.y + d.y - a.y };
}

/** The document on a canvas of a new size, everything shown moved by (dx, dy): every level's plane is the canvas,
 *  so every layer of the tree moves (its transform and each step of its evolution, which stay its reflection), and
 *  a composition's transform also follows the canvas' centre (what it shows moves by (dx, dy) once, at any depth). */
function resized(doc: DrawDocument, canvas: DrawDocument['canvas'], dx: number, dy: number): DrawDocument {
  const d = { x: dx, y: dy };
  const dc = { x: (canvas.width - doc.canvas.width) / 2, y: (canvas.height - doc.canvas.height) / 2 };
  const comps = treeLayers(doc.layers).some(l => l.kind === 'comp');
  if (!dx && !dy && !comps) return { ...doc, canvas };
  const layers = updateTree(doc.layers, (l): Layer => {
    const comp = l.kind === 'comp';
    if (!comp && !dx && !dy) return l;
    const t = moved(l.t, comp, d, dc);
    if (!l.motion) return { ...l, t };
    const keys = l.motion.keys.map(k => ({ ...k, pose: { ...k.pose, t: moved(k.pose.t, comp, d, dc) } }));
    return { ...l, t, motion: { keys } };
  });
  return { ...doc, canvas, layers };
}

/** The side a canvas of this document may have: the animation's when animated, else the profile's. */
export const sideOf = (doc: DrawDocument, profile: EditorProfile) =>
  doc.timeline && profile.animation ? profile.animation.side : profile.limits.side;

/** Another format (its size, capped; « Libre »: `size` or the format's), the content anchored at the centre. A « Fixe »
 *  canvas keeps its format and size, and none becomes one (its host's alone, given at the creation). */
export function setFormat(doc: DrawDocument, format: FormatKey, profile: EditorProfile, size?: Size): DrawDocument {
  if (format === 'fixed' || doc.canvas.format === 'fixed') return doc;
  const side = sideOf(doc, profile);
  const s = format === 'free' && size ? fitSide(size, side) : formatSize(format, side);
  const c = doc.canvas;
  if (c.format === format && c.width === s.width && c.height === s.height) return doc;
  const dx = Math.round((s.width - c.width) / 2);
  const dy = Math.round((s.height - c.height) / 2);
  return resized(doc, { ...c, format, width: s.width, height: s.height }, dx, dy);
}

/** « Libre » grown to hold its content on every frame (up to the side allowed), the layers shifted when it grew to the
 *  left or the top; other formats, or content that fits: the same document. */
export function growCanvas(
  doc: DrawDocument,
  profile: EditorProfile,
  measure: TextMeasure = estimateText,
): DrawDocument {
  if (!FORMATS[doc.canvas.format].grows) return doc;
  const content = shownBounds(doc, measure);
  const g = content && growFree(doc.canvas, content, sideOf(doc, profile));
  if (!g) return doc;
  return resized(doc, { ...doc.canvas, width: g.width, height: g.height }, g.dx, g.dy);
}

/** How `reframe` brings the content into the new size: `proportional`, each layer's centre in proportion to the
 *  canvas (its size kept); `centre`, everything kept as it is around the canvas' centre (« Toile et format »); a
 *  shift (whole pixels), everything moved by it (a book's cover laid on the surface of another binding). */
export type ReframeMode = 'proportional' | 'centre' | { dx: number; dy: number };

/** The document on a canvas of `size` (whole pixels), its format kept (a book duplicated to another format: every page
 *  `proportional`). In proportion, every layer of the tree has its centre — and its evolution's steps theirs — moved
 *  in proportion to the canvas, its size, turn and flips kept. */
export function reframe(doc: DrawDocument, size: Size, mode: ReframeMode): DrawDocument {
  const width = Math.max(1, Math.round(size.width));
  const height = Math.max(1, Math.round(size.height));
  const c = doc.canvas;
  if (c.width === width && c.height === height) return doc;
  const canvas = { ...c, width, height };
  if (mode === 'centre')
    return resized(doc, canvas, Math.round((width - c.width) / 2), Math.round((height - c.height) / 2));
  if (typeof mode === 'object') return resized(doc, canvas, Math.round(mode.dx), Math.round(mode.dy));
  const kx = width / c.width;
  const ky = height / c.height;
  const scaled = (t: Transform): Transform => ({ ...t, x: t.x * kx, y: t.y * ky });
  const layers = updateTree(doc.layers, (l): Layer => {
    const t = scaled(l.t);
    if (!l.motion) return { ...l, t };
    const keys = l.motion.keys.map(k => ({ ...k, pose: { ...k.pose, t: scaled(k.pose.t) } }));
    return { ...l, t, motion: { keys } };
  });
  return { ...doc, canvas, layers };
}
