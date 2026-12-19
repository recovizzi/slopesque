// An SVG's `<text>` read as a text of Dessin (openspec add-draw-app, « Importer, coller, déposer »): its content —
// flattened to lines: a `<tspan>` that carries a position (`x`, `y`, `dy`) starts a new line, the others continue the
// line they are in —, the point it is anchored at, its font (the closest of Dessin's: fonts/match.ts), size, weight,
// slant, alignment (`text-anchor`) and colour, and the matrix that carries it. What it does not read (a `textPath`,
// per-letter positions, a stroke-only text) is lost or left out; a text with no fill is not drawn.
import { TEXT_MAX, type FontKey, type Matrix, type Rgba, type TextLayer } from '@slopesque/draw';
import { matchFont } from '../../../../fonts';
import type { Style } from './svg-style';

/** A text read, before it is placed: `matrix` carries its own plane (the anchor at (x, y), baseline-based) to the SVG's. */
export interface SvgText {
  text: string;
  /** The anchor: the start, middle or end (`align`) of the first line's baseline. */
  x: number;
  y: number;
  font: FontKey;
  /** In the text's own units: the matrix scales it. */
  size: number;
  weight: number;
  italic: boolean;
  align: TextLayer['align'];
  fill: Rgba;
  matrix: Matrix;
}

const UNITS: Readonly<Record<string, number>> = { '': 1, px: 1, pt: 4 / 3, pc: 16, em: 16, rem: 16, mm: 96 / 25.4 };
/** A `font-size` in pixels (a percentage or a keyword: the browser's 16). */
function fontSize(v: string | undefined): number {
  const m = /^\s*([\d.]+)\s*([a-z]*)\s*$/i.exec(v ?? '');
  const n = m ? Number(m[1]) * (UNITS[m[2]!.toLowerCase()] ?? NaN) : NaN;
  return Number.isFinite(n) && n > 0 ? n : 16;
}

/** A `font-weight`: a number to the nearest hundred, `bold` and `bolder` 700, the rest 400. */
function fontWeight(v: string | undefined): number {
  const n = Number(v);
  if (Number.isFinite(n) && n > 0) return Math.min(900, Math.max(100, Math.round(n / 100) * 100));
  return v === 'bold' || v === 'bolder' ? 700 : 400;
}

/** The first number of an attribute (`x="10 20 30"`: 10), null when it has none. */
const first = (el: Element | null, name: string) => {
  const n = parseFloat(el?.getAttribute(name) ?? '');
  return Number.isFinite(n) ? n : null;
};

/** The text's lines: whitespace folded, the lines trimmed, the empty ones dropped. */
function linesOf(el: Element): string[] {
  const lines: string[] = [''];
  const walk = (node: Element) => {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) lines[lines.length - 1] += (child.textContent ?? '').replace(/\s+/g, ' ');
      else if (child instanceof Element && child.localName === 'tspan') {
        const moved = child.hasAttribute('x') || child.hasAttribute('y') || (first(child, 'dy') ?? 0) !== 0;
        if (moved && lines[lines.length - 1]!.trim()) lines.push('');
        walk(child);
      }
    }
  };
  walk(el);
  return lines.map(l => l.trim()).filter(Boolean);
}

/** The text of an element, or null when it draws nothing (empty, no fill, hidden). `fill` is its resolved colour. */
export function readText(el: Element, style: Style, matrix: Matrix, fill: Rgba | null): SvgText | null {
  if (!fill || style.visibility === 'hidden' || style.visibility === 'collapse') return null;
  const text = linesOf(el).join('\n').slice(0, TEXT_MAX);
  if (!text) return null;
  const at = (name: 'x' | 'y') => first(el, name) ?? first(el.querySelector(`tspan[${name}]`), name) ?? 0;
  const anchor = style['text-anchor'];
  return {
    text,
    x: at('x'),
    y: at('y'),
    font: matchFont(style['font-family']),
    size: fontSize(style['font-size']),
    weight: fontWeight(style['font-weight']),
    italic: style['font-style'] === 'italic' || style['font-style'] === 'oblique',
    align: anchor === 'middle' ? 'center' : anchor === 'end' ? 'right' : 'left',
    fill,
    matrix,
  };
}
