// A text layer's box measured with its font (the model's `TextMeasure`, given to its bounds: snapping, « Libre »'s
// growth and crop, the SVG), the way Fabric lays the text out, so that the box is the one painted: each line measured
// by a 2D context at 400 px then scaled (Fabric's cache size), the widest line; a line's height is the size × 1.13
// (Fabric's `_fontSizeMult`) × the line height, the last line without it. Until the font is ready (or without a 2D
// context: the tests), the model's estimate, not remembered. A text box measures as its box (its lines and its
// fitting: the model's `layoutText`, with this measure). The model memoises what it computes with a measure by the
// measure function (an evolving text's state between two steps): `currentMeasure` gives one function per set of ready
// fonts, a new one when a font becomes ready, so that a state computed with the estimate is computed again.
import { estimateText, type TextLayer, type TextMeasure } from '@slopesque/draw';
import { fontStack } from './families';
import { fontReady, fontsGeneration } from './load';

/** Fabric's line box, in font sizes. */
export const LINE_BOX = 1.13;
const AT = 400;

type Styled = Pick<TextLayer, 'font' | 'size' | 'weight' | 'italic'>;

/** The CSS `font` of a text (at its size, or another one). */
const fontCss = (l: Styled, size = l.size) => `${l.italic ? 'italic ' : ''}${l.weight} ${size}px ${fontStack(l.font)}`;

/** A text's lines, as Fabric splits them. */
const textLines = (text: string) => text.split(/\r?\n/);

let context: OffscreenCanvasRenderingContext2D | null | undefined;
const measuring = () =>
  context === undefined
    ? (context = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(1, 1).getContext('2d') : null)
    : context;

const known = new WeakMap<TextLayer, { w: number; h: number }>();

const measureText: TextMeasure = l => {
  if (l.box) return { w: l.box.w, h: l.box.h };
  const ctx = fontReady(l.font) ? measuring() : null;
  if (!ctx) return estimateText(l);
  const hit = known.get(l);
  if (hit) return hit;
  const lines = textLines(l.text);
  ctx.font = fontCss(l, AT);
  const widest = Math.max(0, ...lines.map(s => ctx.measureText(s).width));
  const box = {
    w: (widest * l.size) / AT,
    h: l.size * LINE_BOX * (l.lineHeight * (lines.length - 1) + 1),
  };
  known.set(l, box);
  return box;
};

let current: { generation: number; measure: TextMeasure } | null = null;

/** The measure of texts to give the model now: the same function until a font becomes ready, then a new one. */
export function currentMeasure(): TextMeasure {
  const generation = fontsGeneration();
  if (current?.generation !== generation) current = { generation, measure: l => measureText(l) };
  return current.measure;
}
