// An SVG file read as a drawing (openspec add-draw-app, « Importer, coller, déposer »; design.md § 14): sanitised
// first by DOMPurify (loaded on demand, the first time an SVG comes: scripts, event handlers and references outside
// the file dropped; parsed by the browser into an inert document, never shown), then walked (svg-walk.ts) into our
// paths — never kept nor sent as an SVG, never drawn as an image. Its size: the file's (viewBox, width and height),
// its longest side brought between 1024 and 2048 (vectors have no pixels); its paths centred on (0, 0).
import {
  multiplyMatrix,
  numberList,
  pathBounds,
  transformSubpaths,
  unionRects,
  IDENTITY_MATRIX,
  type Matrix,
  type Path,
} from '@slopesque/draw';
import { walkSvg } from './svg-walk';

/** What an SVG file gives: its paths in its own pixels centred on (0, 0), its size, what was left out. */
export interface SvgDrawing {
  items: Path[];
  width: number;
  height: number;
  /** Elements that draw but were left out (a text, an image, a `use`…). */
  ignored: number;
}

/** The file's text sanitised, its root element (null: no SVG in it). */
export type Sanitise = (text: string) => Element | null;

export const SVG_LIMITS = { bytes: 2 * 1024 * 1024, paths: 2000, nodes: 20_000, least: 1024, most: 2048 };
export const SVG_ERRORS = {
  unreadable: 'Ce SVG ne se lit pas.',
  heavy: 'Ce SVG est trop détaillé pour Dessin.',
  empty: 'Ce SVG ne contient rien que Dessin sache dessiner.',
};
/** « 1 élément ignoré », « 3 éléments ignorés ». */
export const ignoredLine = (n: number) => (n === 1 ? '1 élément ignoré' : `${n} éléments ignorés`);

/** An attribute's value that is no address elsewhere (`http:`, `data:`, `javascript:`…): DOMPurify tests every
 *  attribute it doesn't know as safe against it — geometry included —, so only a scheme is refused. */
const NO_SCHEME = /^(?![a-z][a-z\d+.-]*:)/i;

/** DOMPurify, loaded the first time: the file sanitised for SVG, only references inside it kept. */
async function purify(): Promise<Sanitise> {
  const { default: DOMPurify } = await import('dompurify');
  return text =>
    DOMPurify.sanitize(text, {
      USE_PROFILES: { svg: true, svgFilters: true },
      ALLOWED_URI_REGEXP: NO_SCHEME,
      RETURN_DOM: true,
    })?.querySelector('svg') ?? null;
}

const UNITS: Readonly<Record<string, number>> = {
  '': 1,
  px: 1,
  pt: 4 / 3,
  pc: 16,
  mm: 96 / 25.4,
  cm: 96 / 2.54,
  in: 96,
};
/** A length of the root (`120`, `12mm`), in pixels; null for a percentage or nothing. */
function length(v: string | null): number | null {
  const m = /^\s*([-+]?[\d.]+(?:e[-+]?\d+)?)\s*([a-z]*)\s*$/i.exec(v ?? '');
  const unit = m ? UNITS[m[2]!.toLowerCase()] : undefined;
  const n = m && unit ? Number(m[1]) * unit : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** The root's place: its size and the matrix from its user units to it (viewBox fitted, centred: `meet`). */
function frame(root: Element): { width: number; height: number; matrix: Matrix } | null {
  const vb = numberList(root.getAttribute('viewBox') ?? '');
  const w = length(root.getAttribute('width')),
    h = length(root.getAttribute('height'));
  if (vb.length === 4 && vb[2]! > 0 && vb[3]! > 0) {
    const [x, y, vw, vh] = vb as [number, number, number, number];
    const width = w ?? (h ? (h * vw) / vh : vw),
      height = h ?? (w ? (w * vh) / vw : vh);
    const k = Math.min(width / vw, height / vh);
    const dx = (width - vw * k) / 2 - x * k,
      dy = (height - vh * k) / 2 - y * k;
    return { width, height, matrix: [k, 0, 0, k, dx, dy] };
  }
  return w && h ? { width: w, height: h, matrix: IDENTITY_MATRIX } : null;
}

/** The SVG's drawing from its root (sanitised): its paths centred, its size; or why it can't be one. */
export function drawingOf(root: Element): SvgDrawing | { error: string } {
  const place = frame(root);
  const { paths, ignored } = walkSvg(root, place?.matrix ?? IDENTITY_MATRIX);
  const nodes = paths.reduce((n, p) => n + p.subpaths.reduce((m, s) => m + s.nodes.length, 0), 0);
  if (paths.length > SVG_LIMITS.paths || nodes > SVG_LIMITS.nodes) return { error: SVG_ERRORS.heavy };
  // no size given: the box of what it draws
  const box = place
    ? { x: 0, y: 0, w: place.width, h: place.height }
    : unionRects(paths.map(p => pathBounds(p, IDENTITY_MATRIX)));
  if (!paths.length || !box || box.w <= 0 || box.h <= 0)
    return { error: ignored ? `${SVG_ERRORS.empty} (${ignoredLine(ignored)})` : SVG_ERRORS.empty };
  const longest = Math.max(box.w, box.h);
  const k = longest < SVG_LIMITS.least ? SVG_LIMITS.least / longest : Math.min(1, SVG_LIMITS.most / longest);
  // centred on (0, 0), at its size
  const centre = multiplyMatrix([k, 0, 0, k, 0, 0], [1, 0, 0, 1, -(box.x + box.w / 2), -(box.y + box.h / 2)]);
  return {
    items: paths.map(p => ({
      ...p,
      subpaths: transformSubpaths(p.subpaths, centre),
      stroke: p.stroke && { ...p.stroke, width: p.stroke.width * k },
    })),
    width: Math.max(1, Math.round(box.w * k)),
    height: Math.max(1, Math.round(box.h * k)),
    ignored,
  };
}

/** An SVG file's text as a drawing, or why not (too heavy, unreadable, nothing we can draw). */
export async function readSvg(text: string, sanitise?: Sanitise): Promise<SvgDrawing | { error: string }> {
  if (text.length > SVG_LIMITS.bytes) return { error: SVG_ERRORS.heavy };
  let root: Element | null;
  try {
    root = (sanitise ?? (await purify()))(text);
  } catch {
    return { error: SVG_ERRORS.unreadable };
  }
  return root ? drawingOf(root) : { error: SVG_ERRORS.unreadable };
}
