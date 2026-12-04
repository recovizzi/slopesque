// One layer in SVG: its content in its local plane inside a group carrying its matrix and its mask, inside a group on
// the canvas carrying its opacity and its filter (the shadow, the blur: like the engine, applied to the masked layer).
// The definitions (masks, filters, gradients) are collected in `Defs` with ids of our own (never a layer's id).
import { estimateText, layerBounds, localBounds, type TextMeasure } from '../geometry/bounds.js';
import { pathD } from '../geometry/bezier.js';
import { effectPad, gradientGeometry, shadowDeviation } from '../geometry/effects.js';
import { IDENTITY_MATRIX, layerMatrix } from '../geometry/matrix.js';
import { inkStrokePath, maskOutline } from '../geometry/outline.js';
import { shapePath } from '../geometry/shape-path.js';
import { layerScale } from '../ops/ink.js';
import type { Effect, FontKey, Layer, Path, Rect, Rgba, TextLayer } from '../types.js';
import { colour, el, escapeText, num, paint } from './xml.js';

/** The definitions of a document, numbered in order. */
export class Defs {
  private n = 0;
  readonly parts: string[] = [];
  private readonly blurs = new Map<string, string>();

  /** A new id with this prefix (`m1`, `f2`, `g3`…). */
  id(prefix: string): string {
    this.n += 1;
    return `${prefix}${this.n}`;
  }

  /** A blur filter of the element it is on (its own space), shared by deviation. */
  blur(deviation: number): string {
    const key = num(deviation);
    const known = this.blurs.get(key);
    if (known) return known;
    const id = this.id('b');
    this.parts.push(
      el(
        'filter',
        { id, x: '-50%', y: '-50%', width: '200%', height: '200%' },
        el('feGaussianBlur', { stdDeviation: key }),
      ),
    );
    this.blurs.set(key, id);
    return id;
  }
}

/** The font family of a text (`families`: the fonts embedded), with a generic fallback. */
export type FamilyOf = (font: FontKey) => string;

const url = (id: string) => `url(#${id})`;
const matrix = (l: Layer) =>
  `matrix(${layerMatrix(l.t)
    .map((v, i) => num(v, i < 4 ? 6 : 3))
    .join(' ')})`;

function pathEl(p: Path, fill: string | null): string {
  const d = pathD(p, IDENTITY_MATRIX);
  if (!d) return '';
  const s = p.stroke && p.stroke.width > 0 ? p.stroke : null;
  return el('path', {
    d,
    ...(fill ? { fill } : paint('fill', p.fill)),
    'fill-rule': p.rule === 'evenodd' ? 'evenodd' : null,
    ...(s
      ? { ...paint('stroke', s.paint), 'stroke-width': s.width, 'stroke-linejoin': s.join, 'stroke-linecap': s.cap }
      : {}),
  });
}

function textEl(l: TextLayer, fill: string | null, family: FamilyOf, measure: TextMeasure): string {
  const { w, h } = measure(l);
  const lineH = l.size * l.lineHeight;
  const x = l.align === 'left' ? -w / 2 : l.align === 'right' ? w / 2 : 0;
  const anchor = l.align === 'left' ? 'start' : l.align === 'right' ? 'end' : 'middle';
  const lines = l.text.split(/\r\n|\r|\n/);
  const s = l.stroke && l.stroke.width > 0 ? l.stroke : null;
  const spans = lines
    .map((line, i) => `<tspan x="${num(x)}" y="${num(-h / 2 + (i + 0.5) * lineH)}">${escapeText(line)}</tspan>`)
    .join('');
  return el(
    'text',
    {
      'xml:space': 'preserve',
      'font-family': family(l.font),
      'font-size': l.size,
      'font-weight': l.weight,
      'font-style': l.italic ? 'italic' : null,
      'text-anchor': anchor,
      'dominant-baseline': 'central',
      ...(fill ? { fill } : paint('fill', l.fill)),
      ...(s ? { ...paint('stroke', s.paint), 'stroke-width': s.width, 'stroke-linejoin': s.join } : {}),
    },
    spans,
  );
}

function stop(offset: number, c: Rgba): string {
  const { hex, opacity } = colour(c);
  return el('stop', { offset, 'stop-color': hex, 'stop-opacity': opacity });
}

/** A gradient over the layer's local box: its id, as a fill. */
function gradient(e: Extract<Effect, { kind: 'gradient' }>, box: Rect, defs: Defs): string {
  const id = defs.id('g');
  const g = gradientGeometry(e, box);
  const stops = stop(0, e.from) + stop(1, e.to);
  defs.parts.push(
    g.radial
      ? el('radialGradient', { id, gradientUnits: 'userSpaceOnUse', cx: g.cx, cy: g.cy, r: g.r }, stops)
      : el('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: g.x1, y1: g.y1, x2: g.x2, y2: g.y2 }, stops),
  );
  return url(id);
}

/** The layer's content in its local plane ('' for nothing drawn; null for a kind SVG cannot hold); a gradient
 *  replaces the fills (a path without a fill keeps none). */
function content(l: Layer, defs: Defs, family: FamilyOf, measure: TextMeasure): string | null {
  const g = l.effects.find(e => e.kind === 'gradient');
  const box = g && localBounds(l, measure);
  const fill = g && box ? gradient(g, box, defs) : null;
  switch (l.kind) {
    case 'vector':
      return l.items.map(p => pathEl(p, p.fill !== null ? fill : null)).join('');
    case 'shape':
      return pathEl(shapePath(l, ''), l.fill !== null ? fill : null);
    case 'ink':
      return l.strokes.map(s => pathEl(inkStrokePath(s), fill)).join('');
    case 'text':
      return textEl(l, fill, family, measure);
    default:
      return null;
  }
}

/** The layer's mask (its id), in its local plane: opaque over its content, erased and restored by its strokes. */
function mask(l: Layer, defs: Defs, measure: TextMeasure): string | null {
  if (!l.mask.length) return null;
  const r = localBounds(l, measure) ?? { x: 0, y: 0, w: 0, h: 0 };
  const pad = Math.max(r.w, r.h, ...l.mask.map(m => m.size)) + 8;
  const region = { x: r.x - pad, y: r.y - pad, width: r.w + 2 * pad, height: r.h + 2 * pad };
  const strokes = l.mask.map(m => {
    const o = maskOutline(m);
    if (!o.d) return '';
    const blur = o.feather > 0 ? url(defs.blur(o.feather)) : null;
    return el('path', { d: o.d, fill: m.op === 'erase' ? '#000' : '#fff', filter: blur });
  });
  const id = defs.id('m');
  defs.parts.push(
    el(
      'mask',
      { id, maskUnits: 'userSpaceOnUse', ...region },
      el('rect', { ...region, fill: '#fff' }) + strokes.join(''),
    ),
  );
  return url(id);
}

/** The layer's shadow and blur as one filter on the canvas (its id), in the order of its effects. */
function filter(l: Layer, defs: Defs, measure: TextMeasure): string | null {
  const steps: string[] = [];
  const k = layerScale(l);
  for (const e of l.effects) {
    if (e.kind === 'blur') steps.push(el('feGaussianBlur', { stdDeviation: e.radius }));
    if (e.kind === 'shadow') {
      const { hex, opacity } = colour(e.colour);
      steps.push(
        el('feDropShadow', {
          dx: e.dx * l.t.scaleX,
          dy: e.dy * l.t.scaleY,
          stdDeviation: shadowDeviation(e.blur) * k,
          'flood-color': hex,
          'flood-opacity': opacity,
        }),
      );
    }
  }
  if (!steps.length) return null;
  const b = layerBounds(l, measure) ?? { x: 0, y: 0, w: 0, h: 0 };
  const pad = effectPad(l) + Math.max(b.w, b.h) * 0.1 + 2;
  const id = defs.id('f');
  const region = { x: b.x - pad, y: b.y - pad, width: b.w + 2 * pad, height: b.h + 2 * pad };
  defs.parts.push(el('filter', { id, filterUnits: 'userSpaceOnUse', ...region }, steps.join('')));
  return url(id);
}

/** The layer as SVG ('' when hidden, empty, or of a kind SVG cannot hold: see `svgBlockers`). */
export function layerSvg(l: Layer, defs: Defs, family: FamilyOf, measure: TextMeasure = estimateText): string {
  if (l.hidden) return '';
  const inner = content(l, defs, family, measure);
  if (!inner) return '';
  const local = el('g', { transform: matrix(l), mask: mask(l, defs, measure) }, inner);
  const opacity = l.opacity < 1 ? l.opacity : null;
  const f = filter(l, defs, measure);
  return opacity === null && !f ? local : el('g', { opacity, filter: f }, local);
}
