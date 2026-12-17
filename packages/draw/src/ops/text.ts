// A text's content and style (the Texte tool, spec « Texte et polices »): its words written again, its font, size,
// weight, slant, alignment and line height. A locked text does not change. A style changed from the options bar
// keeps the text where it reads from — the top of its box, and its left edge (left-aligned), its centre (centred) or
// its right edge (right-aligned) —: the box's growth, measured with the fonts by the editor, moves the layer's
// centre accordingly (through its rotation, scale and flips); a text box stays where it is, its text wraps in it. A
// text box's scale, from a gesture, goes into its box (`foldTextBox`: the text wraps, its size stays), and the size its
// fitting draws can be made its own (`keepFittedSize`, « Accepter la taille réduite »).
import { estimateText, type TextMeasure } from '../geometry/bounds.js';
import { anchoredTransform } from '../geometry/text.js';
import { layoutText } from '../geometry/text-box.js';
import { TEXT_MAX, WEIGHT_RANGE } from '../schema/parts.js';
import type { DrawDocument, Id, TextLayer, Transform, VAlign } from '../types.js';
import { updateLayer, updateLayers } from '../layer-update.js';

export type TextStyle = Pick<TextLayer, 'font' | 'size' | 'weight' | 'italic' | 'align' | 'lineHeight'>;
/** A text box's vertical place goes with the style (a point text has none). */
export type TextPatch = Partial<TextStyle & { text: string; valign: VAlign }>;

const KEYS = ['text', 'font', 'size', 'weight', 'italic', 'align', 'lineHeight'] as const;
const SIZE = { min: 1, max: 2000 };

/** The patch, cleaned (the text cut at TEXT_MAX, numbers finite and in range); the same layer when it changes
 *  nothing. */
function patched(l: TextLayer, p: TextPatch): TextLayer {
  const next: TextLayer = { ...l };
  if (p.text !== undefined) next.text = p.text.slice(0, TEXT_MAX);
  if (p.font !== undefined) next.font = p.font;
  if (p.italic !== undefined) next.italic = p.italic;
  if (p.align !== undefined) next.align = p.align;
  if (p.size !== undefined && Number.isFinite(p.size)) next.size = Math.min(SIZE.max, Math.max(SIZE.min, p.size));
  if (p.weight !== undefined && Number.isFinite(p.weight))
    next.weight = Math.round(Math.min(WEIGHT_RANGE.max, Math.max(WEIGHT_RANGE.min, p.weight)) / 100) * 100;
  if (p.lineHeight !== undefined && Number.isFinite(p.lineHeight) && p.lineHeight > 0) next.lineHeight = p.lineHeight;
  if (p.valign !== undefined && l.box && l.box.valign !== p.valign) next.box = { ...l.box, valign: p.valign };
  return KEYS.every(k => next[k] === l[k]) && next.box === l.box ? l : next;
}

/** A text's content or style changed (`t`: its new place too, as the writing left it). */
export function editText(doc: DrawDocument, id: Id, patch: TextPatch, t?: Transform): DrawDocument {
  return updateLayer(doc, id, l => {
    if (l.kind !== 'text' || l.locked) return l;
    const next = patched(l, patch);
    return t && Number.isFinite(t.x) && Number.isFinite(t.y) && (t.x !== l.t.x || t.y !== l.t.y)
      ? { ...next, t: { ...next.t, x: t.x, y: t.y } }
      : next;
  });
}

/** The style of these texts (the other layers, and locked texts, stay), each one anchored where it reads from. */
export function styleTexts(
  doc: DrawDocument,
  ids: readonly Id[],
  style: Omit<TextPatch, 'text'>,
  measure: TextMeasure = estimateText,
): DrawDocument {
  return updateLayers(doc, l => {
    if (l.kind !== 'text' || l.locked || !ids.includes(l.id)) return l;
    const next = patched(l, style);
    if (next === l) return l;
    // a new alignment keeps the box where it is: the text moves inside it
    const t =
      style.align !== undefined && next.align !== l.align ? l.t : anchoredTransform(l, measure(l), measure(next));
    return { ...next, t };
  });
}

/** A text box at scale 1: a gesture's scale folded into its box (the text wraps, its size stays); a point text as it
 *  is. */
export function foldTextBox(l: TextLayer): TextLayer {
  const { scaleX, scaleY } = l.t;
  if (!l.box || (scaleX === 1 && scaleY === 1)) return l;
  const box = { ...l.box, w: l.box.w * scaleX, h: l.box.h * scaleY };
  return { ...l, box, t: { ...l.t, scaleX: 1, scaleY: 1 } };
}

/** « Accepter la taille réduite »: these text boxes take the size their fitting draws them at (their size times its
 *  scale, in points — `pxPerPt` document px each —, rounded down to the half point: they still hold), their fitting
 *  then 1. Point texts, boxes that hold, locked texts and the other layers stay. */
export function keepFittedSize(
  doc: DrawDocument,
  ids: readonly Id[],
  o: { pxPerPt: number; measure?: TextMeasure },
): DrawDocument {
  if (!(o.pxPerPt > 0)) return doc;
  return updateLayers(doc, l => {
    if (l.kind !== 'text' || l.locked || !l.box || !ids.includes(l.id)) return l;
    const { scale } = layoutText(l, o.measure ?? estimateText);
    if (scale >= 1) return l;
    const pt = Math.floor(((l.size * scale) / o.pxPerPt) * 2) / 2;
    return { ...l, size: Math.max(SIZE.min, pt * o.pxPerPt) };
  });
}
