// An SVG's tree read into our paths, texts and pictures (openspec add-draw-app, « Importer, coller, déposer »: an SVG
// becomes vectors, never an image of itself). The groups (`g`, `a`, `switch`, a nested `svg`) with their transforms, the
// paths and the basic shapes, each with its fill (a colour, or a gradient of the file: its first stop), its stroke
// (width scaled by the transforms, join, cap), its rule, its opacities folded into the colours; the `<text>`s (svg-text.ts)
// and the `<image>`s that carry their picture as a `data:` URL (svg-image.ts). What draws but can't be read (another
// image, a `use`, a foreign object…) is left out and counted; what doesn't draw
// (definitions, metadata, the stylesheet) is passed silently. Nothing is fetched, no script exists here: the file was
// sanitised first, and the walk never follows a reference outside the file.
import {
  ellipseSubpath,
  fadeColour,
  matrixScale,
  multiplyMatrix,
  newId,
  parsePathData,
  parseTransform,
  polySubpath,
  rectSubpath,
  svgColour,
  svgOpacity,
  svgPaint,
  SVG_BLACK,
  transformSubpaths,
  IDENTITY_MATRIX,
  type Matrix,
  type Path,
  type Rgba,
  type Stroke,
  type Subpath,
  type SvgPaint,
} from '@slopesque/draw';
import { readImage, type SvgImage } from './svg-image';
import { cascade, ownStyle, stylesheet, type Style } from './svg-style';
import { readText, type SvgText } from './svg-text';

/** Containers walked into. */
const GROUPS = new Set(['g', 'a', 'switch', 'svg']);
/** What draws nothing by itself: passed without a word. */
const SILENT = new Set([
  'defs',
  'title',
  'desc',
  'metadata',
  'style',
  'script',
  'linearGradient',
  'radialGradient',
  'stop',
  'symbol',
  'clipPath',
  'mask',
  'pattern',
  'marker',
  'filter',
]);

export interface SvgWalk {
  paths: Path[];
  /** The texts and the pictures, in the order of the file (each one under what comes after it, as a layer). */
  texts: SvgText[];
  images: SvgImage[];
  /** Elements that draw but were left out. */
  ignored: number;
}

const num = (el: Element, name: string, fallback = 0) => {
  const v = parseFloat(el.getAttribute(name) ?? '');
  return Number.isFinite(v) ? v : fallback;
};
const maybe = (el: Element, name: string) => {
  const v = parseFloat(el.getAttribute(name) ?? '');
  return Number.isFinite(v) ? v : null;
};

/** An element's geometry as subpaths in its own coordinates; null when it is not a shape we read. */
export function shapeOf(el: Element): Subpath[] | null {
  switch (el.localName) {
    case 'path':
      return parsePathData(el.getAttribute('d') ?? '');
    case 'rect': {
      const w = num(el, 'width'),
        h = num(el, 'height');
      return w > 0 && h > 0 ? [rectSubpath(num(el, 'x'), num(el, 'y'), w, h, maybe(el, 'rx'), maybe(el, 'ry'))] : [];
    }
    case 'circle': {
      const r = num(el, 'r');
      return r > 0 ? [ellipseSubpath(num(el, 'cx'), num(el, 'cy'), r, r)] : [];
    }
    case 'ellipse': {
      const rx = num(el, 'rx'),
        ry = num(el, 'ry');
      return rx > 0 && ry > 0 ? [ellipseSubpath(num(el, 'cx'), num(el, 'cy'), rx, ry)] : [];
    }
    case 'line': {
      const p = (x: string, y: string) => ({
        p: { x: num(el, x), y: num(el, y) },
        in: null,
        out: null,
        kind: 'corner' as const,
      });
      return [{ nodes: [p('x1', 'y1'), p('x2', 'y2')], closed: false }];
    }
    case 'polyline':
    case 'polygon': {
      const s = polySubpath(el.getAttribute('points') ?? '', el.localName === 'polygon');
      return s ? [s] : [];
    }
    default:
      return null;
  }
}

/** The file's elements by id (a gradient referenced by a fill). */
function byId(root: Element) {
  const out = new Map<string, Element>();
  for (const el of root.querySelectorAll('[id]')) out.set(el.getAttribute('id')!, el);
  return out;
}

export function walkSvg(root: Element, rootMatrix: Matrix): SvgWalk {
  const ids = byId(root);
  const rules = stylesheet([...root.querySelectorAll('style')].map(s => s.textContent ?? ''));
  const paths: Path[] = [];
  const texts: SvgText[] = [];
  const images: SvgImage[] = [];
  let ignored = 0;

  /** A gradient's first stop colour (following its `href` to the gradient it extends, once). */
  const stopColour = (id: string, current: Rgba, hops = 0): Rgba | null => {
    const g = ids.get(id);
    if (!g || !/Gradient$/.test(g.localName)) return null;
    const stop = [...g.children].find(c => c.localName === 'stop');
    if (!stop) {
      const href = (g.getAttribute('href') ?? g.getAttribute('xlink:href') ?? '').replace(/^#/, '');
      return href && hops < 2 ? stopColour(href, current, hops + 1) : null;
    }
    const c = svgColour(styleOf(stop, 'stop-color') ?? stop.getAttribute('stop-color') ?? 'black', current);
    const a = svgOpacity(styleOf(stop, 'stop-opacity') ?? stop.getAttribute('stop-opacity') ?? '1') ?? 1;
    return c && fadeColour(c, a);
  };
  const resolve = (p: SvgPaint | null, current: Rgba): Rgba | null => {
    if (!p || p.kind === 'none') return null;
    if (p.kind === 'colour') return p.colour;
    return stopColour(p.id, current) ?? resolve(p.fallback, current);
  };

  const paint = (style: Style, kind: 'fill' | 'stroke', k: number): Rgba | null => {
    const current = svgColour(style.color ?? 'black', SVG_BLACK) ?? SVG_BLACK;
    const given = style[kind];
    // unset or unreadable: SVG's initial values, a black fill and no stroke
    const initial: SvgPaint | null = kind === 'fill' ? { kind: 'colour', colour: SVG_BLACK } : null;
    const c = resolve((given === undefined ? null : svgPaint(given, current)) ?? initial, current);
    const own = svgOpacity(style[`${kind}-opacity`] ?? '1') ?? 1;
    return c && fadeColour(c, own * k);
  };

  const draw = (subpaths: Subpath[], style: Style, m: Matrix, k: number, inside: boolean) => {
    if (!subpaths.length) return;
    const fill = inside ? paint(style, 'fill', k) : null;
    const width = parseFloat(style['stroke-width'] ?? '1');
    const strokeColour = Number.isFinite(width) && width > 0 ? paint(style, 'stroke', k) : null;
    if (!fill && !strokeColour) return;
    const join = style['stroke-linejoin'];
    const cap = style['stroke-linecap'];
    const stroke: Stroke | null = strokeColour
      ? {
          paint: strokeColour,
          width: width * matrixScale(m),
          join: join === 'round' || join === 'bevel' ? join : 'miter',
          cap: cap === 'round' || cap === 'square' ? cap : 'butt',
        }
      : null;
    paths.push({
      id: newId(),
      subpaths: transformSubpaths(subpaths, m),
      fill,
      stroke,
      rule: style['fill-rule'] === 'evenodd' ? 'evenodd' : 'nonzero',
    });
  };

  const walk = (el: Element, parent: Style, m: Matrix, k: number, top: boolean) => {
    const name = el.localName;
    if (SILENT.has(name)) return;
    const own = ownStyle(el, rules);
    const style = cascade(parent, own);
    if (style.display === 'none') return;
    const opacity = k * (svgOpacity(own.opacity ?? '1') ?? 1);
    let here = m;
    const t = el.getAttribute('transform');
    if (t) here = multiplyMatrix(m, parseTransform(t) ?? IDENTITY_MATRIX);
    if (GROUPS.has(name)) {
      if (name === 'svg' && !top) here = multiplyMatrix(here, [1, 0, 0, 1, num(el, 'x'), num(el, 'y')]);
      for (const child of el.children) walk(child, style, here, opacity, false);
      return;
    }
    if (name === 'text') {
      const fill = paint(style, 'fill', opacity);
      const text = readText(el, style, here, fill);
      if (text) texts.push(text);
      else if (fill && el.textContent?.trim() && style.visibility !== 'hidden') ignored++; // a text on a path…
      return;
    }
    if (name === 'image') {
      const image = readImage(el, here, opacity);
      if (image) images.push(image);
      else if (style.visibility !== 'hidden') ignored++; // an address elsewhere, another type
      return;
    }
    const shape = shapeOf(el);
    if (!shape) {
      ignored++;
      return;
    }
    if (style.visibility === 'hidden' || style.visibility === 'collapse') return;
    draw(shape, style, here, opacity, name !== 'line');
  };

  walk(root, {}, rootMatrix, 1, true);
  return { paths, texts, images, ignored };
}

/** A property's value in an element's `style` attribute (a stop's colour, not one of the painting properties). */
function styleOf(el: Element, name: string): string | null {
  const m = new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`, 'i').exec(el.getAttribute('style') ?? '');
  return m ? m[1]!.trim() : null;
}
