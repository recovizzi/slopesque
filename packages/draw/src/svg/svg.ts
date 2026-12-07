// The SVG of a vector document (design.md § 8, spec « Télécharger »): vectors and shapes as paths, ink strokes as
// their outlines, texts as texts in their fonts — embedded as `@font-face` data the editor gives (the package has no
// fonts) —, masks as SVG masks, the shadow as `feDropShadow`, the blur as `feGaussianBlur`, the gradient as a linear
// or radial gradient. The canvas' size, « Libre » cropped to its content like the other exports. What cannot be
// written (`svgBlockers`, in French: the reasons the download menu shows) is left out: an image, an animation, a blur
// zone, a composition (it is not vector: it renders frames), an effect without an SVG equivalent. Every text and attribute is escaped (svg/xml.ts).
import { FORMATS } from '../formats.js';
import { contentBounds, estimateText, type TextMeasure } from '../geometry/bounds.js';
import type { DrawDocument, EffectKind, FontKey, Layer, Rect } from '../types.js';
import { Defs, layerSvg } from './layer.js';
import { cssString, el, escapeText, paint } from './xml.js';

/** A font to embed: its family name and its woff2 files, in base64, each with the weights it covers (a CSS
 *  `font-weight` descriptor: « 400 », a variable file's range « 400 700 »; absent: any). */
export interface SvgFont {
  family: string;
  files: readonly { woff2: string; weight?: string }[];
}
export type SvgFonts = Partial<Readonly<Record<FontKey, SvgFont>>>;

export interface SvgOptions {
  /** A text's box, measured with its font (default: an estimate). */
  measure?: TextMeasure;
}

/** The handwritten fonts fall back on `cursive`, the mono one on `monospace`, the others on `sans-serif`. */
const GENERIC: Readonly<Partial<Record<FontKey, string>>> = {
  caveat: 'cursive',
  patrick: 'cursive',
  pacifico: 'cursive',
  marker: 'cursive',
  lora: 'serif',
  playfair: 'serif',
  mono: 'monospace',
};

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
const WEIGHT = /^\d{3}( \d{3})?$/;

/** The effects an SVG holds. */
export const SVG_EFFECTS: readonly EffectKind[] = ['shadow', 'blur', 'gradient'];
/** Why an effect does not, in French (pixel effects: they read or make pixels). */
/** Why a document cannot be an SVG: an animation, a picture, a blurring zone, a composition, or an effect — the glass,
 *  the grain, or any other the SVG does not write (`effect`). */
export type SvgBlocker = 'animation' | 'image' | 'zone' | 'comp' | 'glass' | 'grain' | 'effect';

/** Why the document cannot be an SVG, each reason once, in the order met (none: it can). Hidden layers do not count.
 *  The editor words them. */
export function svgBlockers(doc: DrawDocument): SvgBlocker[] {
  const reasons = new Set<SvgBlocker>();
  if (doc.timeline) reasons.add('animation');
  for (const l of doc.layers) {
    if (l.hidden) continue;
    if (l.kind === 'image') reasons.add('image');
    if (l.kind === 'frames') reasons.add('animation');
    if (l.kind === 'zone') reasons.add('zone');
    if (l.kind === 'comp') reasons.add('comp');
    for (const e of l.effects)
      if (!SVG_EFFECTS.includes(e.kind)) reasons.add(e.kind === 'glass' || e.kind === 'grain' ? e.kind : 'effect');
  }
  return [...reasons];
}

/** The part of the canvas written: the whole canvas, « Libre » its content (the canvas when empty). */
export function svgView(doc: DrawDocument, measure: TextMeasure = estimateText): Rect {
  const whole = { x: 0, y: 0, w: doc.canvas.width, h: doc.canvas.height };
  return FORMATS[doc.canvas.format].grows ? (contentBounds(doc, measure) ?? whole) : whole;
}

function fontFaces(layers: readonly Layer[], fonts: SvgFonts): string {
  const used = new Set(layers.flatMap(l => (l.kind === 'text' && !l.hidden ? [l.font] : [])));
  const faces: string[] = [];
  for (const key of used) {
    const f = fonts[key];
    for (const file of f?.files ?? []) {
      if (!f || !BASE64.test(file.woff2)) continue;
      const weight = file.weight && WEIGHT.test(file.weight) ? `;font-weight:${file.weight}` : '';
      faces.push(
        `@font-face{font-family:"${cssString(f.family)}"${weight};src:url(data:font/woff2;base64,${file.woff2}) format("woff2")}`,
      );
    }
  }
  return faces.join('');
}

/** The document as an SVG file (UTF-8 text). */
export function toSvg(doc: DrawDocument, fonts: SvgFonts, o: SvgOptions = {}): string {
  const measure = o.measure ?? estimateText;
  const view = svgView(doc, measure);
  const defs = new Defs();
  const family = (key: FontKey) => {
    const f = fonts[key];
    return `${f ? `"${cssString(f.family)}", ` : ''}${GENERIC[key] ?? 'sans-serif'}`;
  };
  const body = doc.layers.map(l => layerSvg(l, defs, family, measure)).join('');
  const css = fontFaces(doc.layers, fonts);
  const style = css ? el('style', {}, escapeText(css)) : '';
  const background = doc.canvas.background
    ? el('rect', { x: view.x, y: view.y, width: view.w, height: view.h, ...paint('fill', doc.canvas.background) })
    : '';
  const head = style + defs.parts.join('');
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    el(
      'svg',
      {
        xmlns: 'http://www.w3.org/2000/svg',
        width: view.w,
        height: view.h,
        viewBox: `${view.x} ${view.y} ${view.w} ${view.h}`,
      },
      (head ? el('defs', {}, head) : '') + background + body,
    ) +
    '\n'
  );
}
