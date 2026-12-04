// The canvas and the view kept with the project: the grid and the guides, the background, the format (« Toile et
// format »: the content anchored at the centre), and the growth of « Libre » when the content goes past an edge.
import { formatSize, fitSide, FORMATS, type Size } from '../formats.js';
import { estimateText, contentBounds, type TextMeasure } from '../geometry/bounds.js';
import { growFree } from '../geometry/fit.js';
import type { EditorProfile } from '../profile.js';
import type { DrawDocument, FormatKey, Rgba, View } from '../types.js';

/** Part of the view (grid: off / hidden / visible, its step, the smart guides). */
export function setView(doc: DrawDocument, patch: Partial<View>): DrawDocument {
  const view = { ...doc.view, ...patch };
  const same = view.grid === doc.view.grid && view.step === doc.view.step && view.guides === doc.view.guides;
  return same ? doc : { ...doc, view };
}

/** The canvas' background (null: transparent). */
export const setBackground = (doc: DrawDocument, background: Rgba | null) =>
  doc.canvas.background === background ? doc : { ...doc, canvas: { ...doc.canvas, background } };

/** Every layer shifted by (dx, dy). */
function shift(doc: DrawDocument, dx: number, dy: number): DrawDocument['layers'] {
  if (!dx && !dy) return doc.layers;
  return doc.layers.map(l => ({ ...l, t: { ...l.t, x: l.t.x + dx, y: l.t.y + dy } }));
}

/** The side a canvas of this document may have: the animation's when animated, else the profile's. */
export const sideOf = (doc: DrawDocument, profile: EditorProfile) =>
  doc.timeline && profile.animation ? profile.animation.side : profile.limits.side;

/** Another format (its size, capped; « Libre »: `size` or the format's), the content anchored at the centre. */
export function setFormat(doc: DrawDocument, format: FormatKey, profile: EditorProfile, size?: Size): DrawDocument {
  const side = sideOf(doc, profile);
  const s = fitSide(
    format === 'free' && size ? size : formatSize(format, doc.timeline ? profile.animation : null),
    side,
  );
  const c = doc.canvas;
  if (c.format === format && c.width === s.width && c.height === s.height) return doc;
  const dx = Math.round((s.width - c.width) / 2);
  const dy = Math.round((s.height - c.height) / 2);
  return { ...doc, canvas: { ...c, format, width: s.width, height: s.height }, layers: shift(doc, dx, dy) };
}

/** « Libre » grown to hold its content (up to the side allowed), the layers shifted when it grew to the left or the
 *  top; other formats, or content that fits: the same document. */
export function growCanvas(
  doc: DrawDocument,
  profile: EditorProfile,
  measure: TextMeasure = estimateText,
): DrawDocument {
  if (!FORMATS[doc.canvas.format].grows) return doc;
  const content = contentBounds(doc, measure);
  const g = content && growFree(doc.canvas, content, sideOf(doc, profile));
  if (!g) return doc;
  return { ...doc, canvas: { ...doc.canvas, width: g.width, height: g.height }, layers: shift(doc, g.dx, g.dy) };
}
