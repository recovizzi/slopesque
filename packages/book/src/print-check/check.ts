// The print check of a page (spec F-097, F-098, F-077): informative alerts, never a block. (a) `safe`: an important
// layer (zones.ts `isImportant`) going past the safety zone; (b) `bleed`: an element touching the cut on an edge that
// has a bleed without reaching the drawing's edge (a white line at the cut); (c) `resolution`: an image under 300 dpi
// at its printed size, strong under 200; (d) `hinge`: an element in a cover's hinge (a layer covering the whole board,
// a background, folds as it must); (e) `stroke`: a stroke under 0.25 pt; (f) `text-size`: a rich text or a text box
// whose smallest size, its fitting's scale applied, is under the book's least size. A text cut and a strong lack of
// resolution are dangers (red); the rest warnings (orange). Hidden layers are not printed: never checked. Each alert
// keyed by what it measures (keys.ts), marked « Contrôlé » when the page checked that key.
import { layoutText, richTextOf, type DrawDocument, type DrawRect, type Layer } from '../draw-seam.js';
import { minTextSize } from '@slopesque/shared';
import type { Book } from '../schema/book.js';
import type { Page } from '../schema/page.js';
import { alertKey, dpiKey, sidesKey, sizeKey, strokeKey } from './keys.js';
import { PX_PER_PT } from '../units.js';
import { boxOf, drawnLeaves, imageDpi, thinnestStrokePt } from './measure.js';
import * as say from './messages.js';
import { isImportant, printZones, type PrintZones, type Side } from './zones.js';

export const PRINT_RULES = ['safe', 'bleed', 'resolution', 'hinge', 'stroke', 'text-size'] as const;
export type PrintRule = (typeof PRINT_RULES)[number];
export type PrintLevel = 'warn' | 'danger';
export type PrintFix = 'extend-bleed' | 'into-safe' | 'shrink-image';

/** What a fix is called on its button. */
export const PRINT_FIX_LABELS: Readonly<Record<PrintFix, string>> = {
  'extend-bleed': 'Étendre jusqu’au fond perdu',
  'into-safe': 'Rentrer dans la zone de sécurité',
  'shrink-image': 'Réduire l’image',
};

export interface PrintAlert {
  /** This alert: its rule, what it measures and its layer (keys.ts). */
  key: string;
  /** Marked « Contrôlé » (its key in the page's `checked`): listed, never counted. */
  checked: boolean;
  rule: PrintRule;
  level: PrintLevel;
  /** The top-level layers at fault (choosing the alert chooses them). */
  layerIds: string[];
  /** The risk, in one French sentence. */
  message: string;
  /** Its fix (null: none, or the layer is locked — unlock it to move it —, but the page's background). */
  fix: PrintFix | null;
}

/** Below these, an image prints blurred (strongly); a stroke under this may not print at all. */
export const GOOD_DPI = 300;
export const POOR_DPI = 200;
export const MIN_STROKE_PT = 0.25;
/** Below a hundredth of a pixel, two edges are the same (the rounding of the transforms). */
const EDGE_EPS = 0.01;

const right = (r: DrawRect) => r.x + r.w;
const bottom = (r: DrawRect) => r.y + r.h;

/** The box goes past the rectangle on some side. */
const outside = (b: DrawRect, r: DrawRect) =>
  b.x < r.x - EDGE_EPS || b.y < r.y - EDGE_EPS || right(b) > right(r) + EDGE_EPS || bottom(b) > bottom(r) + EDGE_EPS;

const overlaps = (a: DrawRect, b: DrawRect) =>
  Math.min(right(a), right(b)) - Math.max(a.x, b.x) > EDGE_EPS &&
  Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y) > EDGE_EPS;

const contains = (outer: DrawRect, inner: DrawRect) => !outside(inner, outer);

/** The sides of `r` the box goes past. */
const pastSides = (b: DrawRect, r: DrawRect): Side[] =>
  (
    [
      ['top', b.y < r.y - EDGE_EPS],
      ['right', right(b) > right(r) + EDGE_EPS],
      ['bottom', bottom(b) > bottom(r) + EDGE_EPS],
      ['left', b.x < r.x - EDGE_EPS],
    ] as const
  ).flatMap(([side, past]) => (past ? [side] : []));

/** The edges of the cut this box touches (it reaches the cut, and goes into the page along that edge) without reaching
 *  the drawing's edge. */
export function shortSides(b: DrawRect, z: PrintZones): Side[] {
  const t = z.trim;
  const alongX = b.x < right(t) && right(b) > t.x;
  const alongY = b.y < bottom(t) && bottom(b) > t.y;
  const short: Record<Side, boolean> = {
    left: alongY && b.x <= t.x + EDGE_EPS && right(b) > t.x + EDGE_EPS && b.x > EDGE_EPS,
    right: alongY && right(b) >= right(t) - EDGE_EPS && b.x < right(t) - EDGE_EPS && right(b) < z.surface.w - EDGE_EPS,
    top: alongX && b.y <= t.y + EDGE_EPS && bottom(b) > t.y + EDGE_EPS && b.y > EDGE_EPS,
    bottom:
      alongX && bottom(b) >= bottom(t) - EDGE_EPS && b.y < bottom(t) - EDGE_EPS && bottom(b) < z.surface.h - EDGE_EPS,
  };
  return z.bleedSides.filter(s => short[s]);
}

/** The smallest size a rich layer's or a text box's text is drawn at (points, its fitting applied — a text box's with
 *  the model's estimate of its fonts —, its scale on the page); null: neither (a point text keeps the size chosen). */
function textMinPt(leaf: Layer, book: Book): number | null {
  if (leaf.kind === 'text')
    return leaf.box ? (leaf.size * layoutText(leaf).scale * Math.abs(leaf.t.scaleY)) / PX_PER_PT : null;
  if (leaf.kind !== 'rich') return null;
  const text = richTextOf(leaf);
  const min = text && minTextSize(text, book.defaults.fontSizePt);
  return min === null || min === undefined ? null : min * (leaf.fit.on ? leaf.fit.scale : 1);
}

/** The page's background (« Image de fond »: a picture pinned under the others, locked by the page itself): its alerts
 *  keep their fix, as an image's do — its lock keeps it from a stray gesture, not from a fix asked for (fix.ts). */
export const fixesLocked = (l: Layer) => l.pin === 'bottom';

/** An alert found, before its key: what it measured (and the leaf at fault under a composition). */
type Found = Omit<PrintAlert, 'key' | 'checked' | 'layerIds'> & { measure: string; leaf?: string };

/** The alerts of one top-level layer, each keyed (keys.ts) and marked when the page checked it. */
function layerAlerts(
  doc: DrawDocument,
  l: Layer,
  page: Pick<Page, 'important' | 'checked'>,
  book: Book,
  z: PrintZones,
) {
  const out: Found[] = [];
  const fix = (f: PrintFix) => (l.locked && !fixesLocked(l) ? null : f);
  const b = boxOf(doc, l);
  if (b && isImportant(page, l) && outside(b, z.safe)) {
    const measure = sidesKey(pastSides(b, z.safe));
    out.push({ rule: 'safe', level: 'danger', message: say.safeSentence(l), fix: fix('into-safe'), measure });
  }
  const short = b ? shortSides(b, z) : [];
  if (short.length) {
    const measure = sidesKey(short);
    out.push({ rule: 'bleed', level: 'warn', message: say.bleedSentence(l), fix: fix('extend-bleed'), measure });
  }
  const dpi = imageDpi(doc, l);
  if (dpi !== null && dpi < GOOD_DPI - 1e-6) {
    const strong = dpi < POOR_DPI - 1e-6;
    const message = say.resolutionSentence(l, dpi, strong);
    const level = strong ? 'danger' : 'warn';
    out.push({ rule: 'resolution', level, message, fix: fix('shrink-image'), measure: dpiKey(dpi) });
  }
  if (b && z.hinge && overlaps(b, z.hinge) && !(l.pin === 'bottom' || contains(b, z.trim))) {
    const measure = z.hinge.x + z.hinge.w / 2 < z.surface.w / 2 ? 'left' : 'right';
    out.push({ rule: 'hinge', level: 'warn', message: say.hingeSentence(l), fix: fix('into-safe'), measure });
  }
  const pt = thinnestStrokePt(doc, l);
  if (pt !== null && pt < MIN_STROKE_PT - 1e-9)
    out.push({ rule: 'stroke', level: 'warn', message: say.strokeSentence(l, pt), fix: null, measure: strokeKey(pt) });
  for (const { leaf } of drawnLeaves(doc, l)) {
    const min = textMinPt(leaf, book);
    if (min !== null && min < book.defaults.minFontSizePt - 1e-9) {
      const message = say.textSizeSentence(leaf, min, book.defaults.minFontSizePt);
      const at = leaf.id === l.id ? undefined : leaf.id;
      out.push({ rule: 'text-size', level: 'warn', message, fix: null, measure: sizeKey(min), leaf: at });
    }
  }
  return out.map(({ measure, leaf, ...a }) => {
    const key = leaf ? alertKey(a.rule, measure, leaf, l.id) : alertKey(a.rule, measure, l.id);
    return { ...a, key, checked: page.checked.includes(key), layerIds: [l.id] };
  });
}

const LEVEL_ORDER: Record<PrintLevel, number> = { danger: 0, warn: 1 };

/** The print check of a page of this book: the dangers first, then by rule, then from the top layer down; those the
 *  page checked marked so. */
export function printCheck(
  page: Pick<Page, 'id' | 'role' | 'draw' | 'important' | 'checked'>,
  book: Book,
): PrintAlert[] {
  const z = printZones(page, book);
  const doc = page.draw;
  const alerts = doc.layers
    .filter(l => !l.hidden)
    .toReversed()
    .flatMap(l => layerAlerts(doc, l, page, book, z));
  return alerts.toSorted(
    (a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || PRINT_RULES.indexOf(a.rule) - PRINT_RULES.indexOf(b.rule),
  );
}

/** How many alerts still to check of each gravity (the page list's dot, kept in the page's reference): a checked one
 *  is never counted. */
export function printAlertCounts(alerts: readonly PrintAlert[]): { warn: number; danger: number } {
  const open = alerts.filter(a => !a.checked);
  return {
    warn: open.filter(a => a.level === 'warn').length,
    danger: open.filter(a => a.level === 'danger').length,
  };
}
