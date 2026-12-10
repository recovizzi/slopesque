// Where a text stays when its box grows: it reads from its top, and its left edge, centre or right edge.
import type { TextLayer, Transform } from '../types.js';
import type { TextMeasure } from './bounds.js';
import { applyLinear, layerMatrix } from './matrix.js';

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

/** How far along its box a line starts, by alignment: the left edge, the centre, the right edge. */
const ALIGN_SHARE: Record<TextLayer['align'], number> = { left: 0, center: 0.5, right: 1 };

/** Where `shown`, the first graphemes of the text `whole`, stays so that its line being typed sits where the whole
 *  text's layout draws it (the whole text drawn, its graphemes to come transparent): its top kept, and that line's
 *  start kept. Exact for one line; the earlier lines of a centred or right-aligned text move by a share of what remains
 *  of the line being typed (one transform cannot place each line). The layer's new transform. */
export function revealedTransform(whole: TextLayer, shown: TextLayer, measure: TextMeasure): Transform {
  const lineWidth = (text: string) => measure({ ...whole, text }).w;
  const lines = shown.text.split('\n');
  const typed = lines[lines.length - 1];
  const full = whole.text.split('\n')[lines.length - 1] ?? typed;
  const [before, after] = [measure(whole), measure(shown)];
  const share = ALIGN_SHARE[whole.align];
  const x = (after.w - before.w) / 2 + share * (before.w - lineWidth(full) - (after.w - lineWidth(typed)));
  const d = applyLinear(layerMatrix(whole.t), { x, y: (after.h - before.h) / 2 });
  return { ...whole.t, x: whole.t.x + d.x, y: whole.t.y + d.y };
}
