// A text layer's box measured with its font (the model's `TextMeasure`, given to its bounds: snapping, « Libre »'s
// growth and crop, the SVG), the way Fabric lays the text out, so that the box is the one painted: each line measured
// by a 2D context at 400 px then scaled (Fabric's cache size), the widest line; a line's height is the size × 1.13
// (Fabric's `_fontSizeMult`) × the line height, the last line without it. Until the font is ready (or without a 2D
// context: the tests), the model's estimate, not remembered.
import { estimateText, type TextLayer, type TextMeasure } from '@slopesque/draw';
import { fontStack } from './families';
import { fontReady } from './load';

/** Fabric's line box, in font sizes. */
export const LINE_BOX = 1.13;
const AT = 400;

type Styled = Pick<TextLayer, 'font' | 'size' | 'weight' | 'italic'>;

/** The CSS `font` of a text (at its size, or another one). */
export const fontCss = (l: Styled, size = l.size) =>
  `${l.italic ? 'italic ' : ''}${l.weight} ${size}px ${fontStack(l.font)}`;

/** A text's lines, as Fabric splits them. */
export const textLines = (text: string) => text.split(/\r?\n/);

let context: OffscreenCanvasRenderingContext2D | null | undefined;
const measuring = () =>
  context === undefined
    ? (context = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(1, 1).getContext('2d') : null)
    : context;

const known = new WeakMap<TextLayer, { w: number; h: number }>();

export const measureText: TextMeasure = l => {
  const ctx = fontReady(l.font) ? measuring() : null;
  if (!ctx) return estimateText(l);
  const hit = known.get(l);
  if (hit) return hit;
  const lines = textLines(l.text);
  ctx.font = fontCss(l, AT);
  const widest = Math.max(0, ...lines.map(s => ctx.measureText(s).width));
  const box = {
    w: l.boxWidth ?? (widest * l.size) / AT,
    h: l.size * LINE_BOX * (l.lineHeight * (lines.length - 1) + 1),
  };
  known.set(l, box);
  return box;
};
