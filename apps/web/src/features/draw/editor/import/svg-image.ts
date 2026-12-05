// An SVG's `<image>` read (openspec add-draw-app, « Importer, coller, déposer »): only a picture the file carries in
// itself — a `data:` URL, base64, of a PNG, JPEG, WebP or GIF; anything else (an address elsewhere, another type, an
// SVG within the SVG) is not read, the walk counts it. Nothing is fetched and nothing decoded here: the bytes stay
// base64 until the editor keeps the picture (svg-images.ts). Its place: the rectangle `x`, `y`, `width`, `height` (the
// picture's own size when missing) in which `preserveAspectRatio` fits it, carried by the matrix.
import type { Matrix } from '@slopesque/draw';
import { DATA_IMAGE } from './svg-purify';

/** A picture of the file, before it is kept. */
export interface SvgImage {
  mime: string;
  /** The picture's bytes, base64. */
  base64: string;
  x: number;
  y: number;
  /** null: the picture's own size (or, with only one given, the other follows its ratio). */
  width: number | null;
  height: number | null;
  /** `preserveAspectRatio="none"`: stretched to the rectangle. */
  stretch: boolean;
  /** Where it sits in the rectangle when it does not fill it: 0 (min), 0.5 (mid), 1 (max), on each axis. */
  align: { x: number; y: number };
  /** The opacity of the element and its groups. */
  opacity: number;
  /** The element's own plane (the rectangle's corner at (x, y)) to the SVG's. */
  matrix: Matrix;
}

const number = (el: Element, name: string) => {
  const n = parseFloat(el.getAttribute(name) ?? '');
  return Number.isFinite(n) ? n : null;
};
const ALIGN = { min: 0, mid: 0.5, max: 1 } as const;

/** The picture of an `<image>`, or null when it is not one the file carries (or has no area). */
export function readImage(el: Element, matrix: Matrix, opacity: number): SvgImage | null {
  const href = (el.getAttribute('href') ?? el.getAttribute('xlink:href') ?? '').trim();
  if (!DATA_IMAGE.test(href)) return null;
  const comma = href.indexOf(',');
  const width = number(el, 'width'),
    height = number(el, 'height');
  if ((width !== null && width <= 0) || (height !== null && height <= 0)) return null;
  const par = /^\s*(?:defer\s+)?(none|x(min|mid|max)y(min|mid|max))\b/i.exec(
    el.getAttribute('preserveAspectRatio') ?? '',
  );
  const at = (v: string | undefined) => ALIGN[(v?.toLowerCase() ?? 'mid') as keyof typeof ALIGN];
  return {
    mime: /^data:(image\/[a-z]+)/i.exec(href)![1]!.toLowerCase(),
    base64: href.slice(comma + 1).replace(/\s+/g, ''),
    x: number(el, 'x') ?? 0,
    y: number(el, 'y') ?? 0,
    width,
    height,
    stretch: par?.[1]?.toLowerCase() === 'none',
    align: { x: at(par?.[2]), y: at(par?.[3]) },
    opacity,
    matrix,
  };
}
