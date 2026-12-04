// The two colours and the paints of layers: recolour the selection by Paint's rule (COLOUR_RULE), set a colour,
// remember it among the recent ones, swap them (X), black and white (D) and back (D again). `palette.before` is set
// by D only; any other change of the two colours forgets it (the D button pops up).
import { addRecent, BLACK, COLOUR_RULE, WHITE, type ColourRole } from '../palette.js';
import type { DrawDocument, Id, Layer, Palette, Path, Rgba } from '../types.js';
import { updateLayers } from './common.js';

const withPalette = (doc: DrawDocument, p: Palette): DrawDocument =>
  p.primary === doc.palette.primary &&
  p.secondary === doc.palette.secondary &&
  p.before === doc.palette.before &&
  p.recent === doc.palette.recent
    ? doc
    : { ...doc, palette: p };

/** One of the two colours. */
export const setColour = (doc: DrawDocument, role: ColourRole, colour: Rgba) =>
  doc.palette[role] === colour ? doc : withPalette(doc, { ...doc.palette, [role]: colour, before: null });

/** A colour chosen: first of the recent ones (8, without duplicates). */
export function rememberColour(doc: DrawDocument, colour: Rgba): DrawDocument {
  if (doc.palette.recent[0] === colour) return doc;
  return withPalette(doc, { ...doc.palette, recent: addRecent(doc.palette.recent, colour) });
}

/** X: the primary and the secondary trade places. */
export const swapColours = (doc: DrawDocument) =>
  withPalette(doc, { ...doc.palette, primary: doc.palette.secondary, secondary: doc.palette.primary, before: null });

/** D: black and white, the colours before kept; D again: those colours back. Already black and white (not from D):
 *  nothing changes. */
export function toggleBlackWhite(doc: DrawDocument): DrawDocument {
  const p = doc.palette;
  if (p.before) return withPalette(doc, { ...p, ...p.before, before: null });
  if (p.primary === BLACK && p.secondary === WHITE) return doc;
  return withPalette(doc, {
    ...p,
    primary: BLACK,
    secondary: WHITE,
    before: { primary: p.primary, secondary: p.secondary },
  });
}

function recolourPath(p: Path, role: ColourRole, c: Rgba): Path {
  const rule = COLOUR_RULE.vector;
  const fill = rule.fill === role && p.fill !== null && p.fill !== c ? c : p.fill;
  const stroke = rule.stroke === role && p.stroke && p.stroke.paint !== c ? { ...p.stroke, paint: c } : p.stroke;
  return fill === p.fill && stroke === p.stroke ? p : { ...p, fill, stroke };
}

/** A layer's paints that take this role, in this colour (the same layer when none changes). */
function recolourLayer(l: Layer, role: ColourRole, c: Rgba): Layer {
  switch (l.kind) {
    case 'shape': {
      const r = COLOUR_RULE.shape;
      const fill = r.fill === role && l.fill !== null && l.fill !== c ? c : l.fill;
      const stroke = r.stroke === role && l.stroke && l.stroke.paint !== c ? { ...l.stroke, paint: c } : l.stroke;
      return fill === l.fill && stroke === l.stroke ? l : { ...l, fill, stroke };
    }
    case 'text':
      return COLOUR_RULE.text.fill === role && l.fill !== c ? { ...l, fill: c } : l;
    case 'ink': {
      if (COLOUR_RULE.ink.colour !== role || l.strokes.every(s => s.colour === c)) return l;
      return { ...l, strokes: l.strokes.map(s => (s.colour === c ? s : { ...s, colour: c })) };
    }
    case 'vector': {
      const items = l.items.map(p => recolourPath(p, role, c));
      return items.every((p, i) => p === l.items[i]) ? l : { ...l, items };
    }
    default:
      return l;
  }
}

/** The chosen layers recoloured by the rule (a shape's or a vector's fill: primary, outline: secondary; a text:
 *  secondary; ink strokes: primary); a paint that is none (no fill, no outline) stays none; locked layers stay. */
export const recolour = (doc: DrawDocument, ids: readonly Id[], role: ColourRole, colour: Rgba) =>
  updateLayers(doc, l => (ids.includes(l.id) && !l.locked ? recolourLayer(l, role, colour) : l));
