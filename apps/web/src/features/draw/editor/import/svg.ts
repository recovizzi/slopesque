// An SVG file read as a drawing (openspec add-draw-app, « Importer, coller, déposer »; design.md § 14): sanitised
// first (svg-purify.ts: scripts, event handlers and references outside the file dropped), then walked (svg-walk.ts)
// into our paths, texts and pictures — never kept nor sent as an SVG, never drawn as an image of itself —. Its size: the
// file's (viewBox, width and height), its longest side brought between 1024 and 2048 (vectors have no pixels); what it
// holds centred on (0, 0): the paths by their points, the texts and pictures by their matrix.
import {
  applyMatrix,
  multiplyMatrix,
  numberList,
  pathBounds,
  transformSubpaths,
  unionRects,
  IDENTITY_MATRIX,
  type Matrix,
  type Path,
} from '@slopesque/draw';
import type { SvgImage } from './svg-image';
import { purify, type Sanitise } from './svg-purify';
import type { SvgText } from './svg-text';
import { walkSvg } from './svg-walk';

export type { SvgImage, SvgText };

/** What an SVG file gives: its paths in its own pixels centred on (0, 0), its texts and pictures (their matrices in
 *  the same plane), its size, what was left out. */
export interface SvgDrawing {
  items: Path[];
  texts: SvgText[];
  images: SvgImage[];
  width: number;
  height: number;
  /** Elements that draw but were left out (a picture at an address, a `use`, a text on a path…). */
  ignored: number;
}

/** `bytes`: the file's text, its embedded pictures included (they weigh a third more in base64). */
export const SVG_LIMITS = { bytes: 16 * 1024 * 1024, paths: 2000, nodes: 20_000, least: 1024, most: 2048 };
export const SVG_ERRORS = {
  unreadable: 'Ce SVG ne se lit pas.',
  heavy: 'Ce SVG est trop détaillé pour Dessin.',
  empty: 'Ce SVG ne contient rien que Dessin sache dessiner.',
};
/** « 1 élément ignoré », « 3 éléments ignorés ». */
export const ignoredLine = (n: number) => (n === 1 ? '1 élément ignoré' : `${n} éléments ignorés`);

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

/** The box of what the file draws when it gives no size: its paths and its pictures. */
function drawnBox(paths: readonly Path[], images: readonly SvgImage[]) {
  const pictures = images.flatMap(i => {
    const [w, h] = [i.width ?? 0, i.height ?? 0];
    return w > 0 && h > 0 ? [{ x: i.x, y: i.y, w, h, m: i.matrix }] : [];
  });
  const boxes = pictures.map(({ x, y, w, h, m }) => {
    const c = [
      applyMatrix(m, { x, y }),
      applyMatrix(m, { x: x + w, y }),
      applyMatrix(m, { x, y: y + h }),
      applyMatrix(m, { x: x + w, y: y + h }),
    ];
    const xs = c.map(p => p.x),
      ys = c.map(p => p.y);
    return {
      x: Math.min(...xs),
      y: Math.min(...ys),
      w: Math.max(...xs) - Math.min(...xs),
      h: Math.max(...ys) - Math.min(...ys),
    };
  });
  return unionRects([...paths.map(p => pathBounds(p, IDENTITY_MATRIX)), ...boxes]);
}

/** The SVG's drawing from its root (sanitised): what it holds centred, its size; or why it can't be one. */
export function drawingOf(root: Element): SvgDrawing | { error: string } {
  const place = frame(root);
  const { paths, texts, images, ignored } = walkSvg(root, place?.matrix ?? IDENTITY_MATRIX);
  const nodes = paths.reduce((n, p) => n + p.subpaths.reduce((m, s) => m + s.nodes.length, 0), 0);
  if (paths.length > SVG_LIMITS.paths || nodes > SVG_LIMITS.nodes) return { error: SVG_ERRORS.heavy };
  // no size given: the box of what it draws
  const box = place ? { x: 0, y: 0, w: place.width, h: place.height } : drawnBox(paths, images);
  if (!(paths.length + texts.length + images.length) || !box || box.w <= 0 || box.h <= 0)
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
    texts: texts.map(t => ({ ...t, matrix: multiplyMatrix(centre, t.matrix) })),
    images: images.map(i => ({ ...i, matrix: multiplyMatrix(centre, i.matrix) })),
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
