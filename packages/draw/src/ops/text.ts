// A text's content and style (the Texte tool, spec « Texte et polices »): its words written again, its font, size,
// weight, slant, alignment and line height. A locked text does not change. A style changed from the options bar
// keeps the text where it reads from — the top of its box, and its left edge (left-aligned), its centre (centred) or
// its right edge (right-aligned) —: the box's growth, measured with the fonts by the editor, moves the layer's
// centre accordingly (through its rotation, scale and flips).
import { estimateText, type TextMeasure } from '../geometry/bounds.js';
import { applyLinear, layerMatrix } from '../geometry/matrix.js';
import type { DrawDocument, Id, TextLayer, Transform } from '../types.js';
import { updateLayer, updateLayers } from './common.js';

/** The longest text a layer holds (the schema's limit). */
export const TEXT_MAX = 10_000;

export type TextStyle = Pick<TextLayer, 'font' | 'size' | 'weight' | 'italic' | 'align' | 'lineHeight'>;
export type TextPatch = Partial<TextStyle & { text: string }>;

const KEYS = ['text', 'font', 'size', 'weight', 'italic', 'align', 'lineHeight'] as const;
const SIZE = { min: 1, max: 2000 };
const WEIGHT = { min: 100, max: 900 };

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
    next.weight = Math.round(Math.min(WEIGHT.max, Math.max(WEIGHT.min, p.weight)) / 100) * 100;
  if (p.lineHeight !== undefined && Number.isFinite(p.lineHeight) && p.lineHeight > 0) next.lineHeight = p.lineHeight;
  return KEYS.every(k => next[k] === l[k]) ? l : next;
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

/** Where the text stays when its box goes from `before` to `after`: the layer's new transform. */
export function anchoredTransform(
  l: TextLayer,
  before: { w: number; h: number },
  after: { w: number; h: number },
): Transform {
  const dw = after.w - before.w;
  const local = { x: l.align === 'left' ? dw / 2 : l.align === 'right' ? -dw / 2 : 0, y: (after.h - before.h) / 2 };
  const d = applyLinear(layerMatrix(l.t), local);
  return { ...l.t, x: l.t.x + d.x, y: l.t.y + d.y };
}

/** The style of these texts (the other layers, and locked texts, stay), each one anchored where it reads from. */
export function styleTexts(
  doc: DrawDocument,
  ids: readonly Id[],
  style: Partial<TextStyle>,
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
