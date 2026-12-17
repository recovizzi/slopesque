// A layer between two steps of its evolution (openspec add-draw-motion, design.md § 5): at eased progress e, its
// evolving fields mixed — position in a straight line, rotation by the passage's travel (rotation.ts), scale by its
// logarithm (a flip that differs: the signed scale linearly, the « card turn », kept off 0), opacity; a shape's size,
// corners, star hollow and paints, or its paths when it turns into another sort (match.ts: a vector of the same id
// between the steps); a vector's points and paints; a text's size, colours, line height, box width and its text by
// its mode (text-motion.ts: a « Fondu » draws two layers, a « Machine à écrire » reveals its graphemes), anchored on its
// alignment so it does not shake; a zone's intensity. What cannot be mixed switches at e ≥ 0.5 (fonts, weight,
// italic, alignment, sides, joins, the ratio lock); « Rebond »'s overshoot is bounded per field. What does not evolve
// (mask, effects, strokes, cells, contents, name) is the layer's own.
import { mixColour, mixPaint, mixStroke } from '../colour-mix.js';
import { estimateText, type TextMeasure } from '../geometry/bounds.js';
import { shapeSubpaths } from '../geometry/shape-path.js';
import { anchoredTransform } from '../geometry/text.js';
import { baseOf } from '../layers.js';
import type { Layer, MotionKey, Path, Pose, PoseOf, TextLayer, Transform, VectorLayer } from '../types.js';
import { mixPaths } from './match.js';
import { posed } from './pose.js';
import { angleAt, mod360 } from './rotation.js';
import { countText, resolveTextMode, scrambleText, typeText } from './text-motion.js';

/** « Machine à écrire »: only the first `graphemes` graphemes of the text are painted (the others transparent, the
 *  layout the whole text's). */
export interface Reveal {
  graphemes: number;
}
/** One drawing of a layer on a frame (a « Fondu » text: two). */
export interface Drawn {
  layer: Layer;
  reveal: Reveal | null;
}

/** A layer's state on a frame: one layer (what the editor shows and edits), and what the recipe draws. */
export interface Mixed {
  layer: Layer;
  drawn: Drawn[];
}

export interface MixContext {
  measure?: TextMeasure;
  /** « Brouillage »'s seed: the layer's and the frame's ids. */
  seed: string;
  /** The passage's rotation travel (degrees, signed). */
  travel: number;
}

const lerp = (a: number, b: number, e: number) => a + (b - a) * e;
const late = <T>(a: T, b: T, e: number) => (e >= 0.5 ? b : a);
const MIN_SCALE = 0.001;

/** One axis of the scale (and its flip): by the logarithm, or signed and linear when the flips differ. */
function mixScale(sa: number, fa: boolean, sb: number, fb: boolean, e: number): [number, boolean] {
  if (fa === fb) return [Math.max(MIN_SCALE, Math.exp(lerp(Math.log(sa), Math.log(sb), e))), fa];
  const s = lerp(fa ? -sa : sa, fb ? -sb : sb, e);
  return [Math.max(MIN_SCALE, Math.abs(s)), s < 0];
}

/** Two transforms mixed at e, the rotation along `travel`. */
function mixTransform(a: Transform, b: Transform, e: number, travel: number): Transform {
  const [scaleX, flipX] = mixScale(a.scaleX, a.flipX, b.scaleX, b.flipX, e);
  const [scaleY, flipY] = mixScale(a.scaleY, a.flipY, b.scaleY, b.flipY, e);
  return {
    x: lerp(a.x, b.x, e),
    y: lerp(a.y, b.y, e),
    rotation: mod360(angleAt(a.rotation, travel, e)),
    scaleX,
    scaleY,
    flipX,
    flipY,
    lockRatio: late(a.lockRatio, b.lockRatio, e),
  };
}

const shapePaths = new WeakMap<Pose, Path[]>();
/** A shape step's own path (cached by the step: the matching caches on the lists' identity). */
function pathsOfShape(p: PoseOf<'shape'>, id: string): Path[] {
  let paths = shapePaths.get(p);
  if (!paths)
    shapePaths.set(p, (paths = [{ id, subpaths: shapeSubpaths(p), fill: p.fill, stroke: p.stroke, rule: 'nonzero' }]));
  return paths;
}

/** A shape layer as a vector of these paths (same id and base): a shape between two sorts of shape. */
function asVector(l: Layer, items: Path[], t: Transform, opacity: number): VectorLayer {
  return { ...baseOf(l), kind: 'vector', t, opacity, items };
}

/** A text drawn at its mixed state, anchored on its alignment (the box between the two steps' boxes). */
function anchored(t: TextLayer, from: TextLayer, to: TextLayer, e: number, measure: TextMeasure): TextLayer {
  const [a, b] = [measure(from), measure(to)];
  const before = { w: lerp(a.w, b.w, e), h: lerp(a.h, b.h, e) };
  return { ...t, t: anchoredTransform(t, before, measure(t)) };
}

/** A text between two steps. */
function mixText(
  l: TextLayer,
  A: PoseOf<'text'>,
  B: PoseOf<'text'>,
  e: number,
  base: Pick<Layer, 't' | 'opacity'>,
  c: MixContext,
): Mixed {
  const measure = c.measure ?? estimateText;
  const from = posed(l, A) as TextLayer;
  const to = posed(l, B) as TextLayer;
  const style: TextLayer = {
    ...l,
    ...base,
    size: Math.max(MIN_SCALE, lerp(A.size, B.size, e)),
    lineHeight: Math.max(MIN_SCALE, lerp(A.lineHeight, B.lineHeight, e)),
    box:
      A.box && B.box
        ? {
            w: Math.max(1, lerp(A.box.w, B.box.w, e)),
            h: Math.max(1, lerp(A.box.h, B.box.h, e)),
            valign: late(A.box.valign, B.box.valign, e),
          }
        : late(A.box, B.box, e),
    fill: mixColour(A.fill, B.fill, e),
    stroke: mixStroke(A.stroke, B.stroke, e),
    font: late(A.font, B.font, e),
    weight: late(A.weight, B.weight, e),
    italic: late(A.italic, B.italic, e),
    align: late(A.align, B.align, e),
    text: B.text,
  };
  const k = Math.max(0, Math.min(1, e));
  switch (resolveTextMode(A.text, B.text, A.mode)) {
    case 'count': {
      const layer = anchored({ ...style, text: countText(A.text, B.text, e) }, from, to, e, measure);
      return { layer, drawn: [{ layer, reveal: null }] };
    }
    case 'scramble': {
      const layer = anchored({ ...style, text: scrambleText(B.text, e, c.seed) }, from, to, e, measure);
      return { layer, drawn: [{ layer, reveal: null }] };
    }
    case 'type': {
      const typed = typeText(A.text, B.text, e);
      const layer = anchored({ ...style, text: typed.text }, from, to, e, measure);
      return { layer, drawn: [{ layer, reveal: typed.reveal === null ? null : { graphemes: typed.reveal } }] };
    }
    case 'fade': {
      // each text its own style, both at the mixed transform, their opacities crossed
      const out = anchored({ ...from, t: base.t, opacity: base.opacity * (1 - k) }, from, to, e, measure);
      const into = anchored({ ...to, t: base.t, opacity: base.opacity * k }, from, to, e, measure);
      const layer = { ...(k < 0.5 ? out : into), opacity: base.opacity };
      return {
        layer,
        drawn: [
          { layer: out, reveal: null },
          { layer: into, reveal: null },
        ],
      };
    }
  }
}

const one = (layer: Layer): Mixed => ({ layer, drawn: [{ layer, reveal: null }] });

/** The layer between steps `a` and `b` at eased progress e (strictly between them: a step shows its own state). */
export function mixLayer(l: Layer, a: MotionKey, b: MotionKey, e: number, c: MixContext): Mixed {
  const A = a.pose;
  const B = b.pose;
  const t = mixTransform(A.t, B.t, e, c.travel);
  const opacity = Math.max(0, Math.min(1, lerp(A.opacity, B.opacity, e)));
  const base = { t, opacity };
  if (A.kind !== l.kind || B.kind !== l.kind) return one(posed(l, late(A, B, e)));
  if (l.kind === 'vector' && A.kind === 'vector' && B.kind === 'vector')
    return one({ ...l, ...base, items: mixPaths(A.items, B.items, e) });
  if (l.kind === 'shape' && A.kind === 'shape' && B.kind === 'shape') {
    if (A.shape !== B.shape)
      return one(asVector(l, mixPaths(pathsOfShape(A, l.id), pathsOfShape(B, l.id), e), t, opacity));
    return one({
      ...l,
      ...base,
      w: Math.max(0, lerp(A.w, B.w, e)),
      h: Math.max(0, lerp(A.h, B.h, e)),
      corner: Math.max(0, lerp(A.corner, B.corner, e)),
      inner: Math.max(0.05, Math.min(1, lerp(A.inner, B.inner, e))),
      sides: late(A.sides, B.sides, e),
      fill: mixPaint(A.fill, B.fill, e),
      stroke: mixStroke(A.stroke, B.stroke, e),
    });
  }
  if (l.kind === 'text' && A.kind === 'text' && B.kind === 'text') return mixText(l, A, B, e, base, c);
  if (l.kind === 'zone' && A.kind === 'zone' && B.kind === 'zone')
    return one({ ...l, ...base, amount: Math.max(MIN_SCALE, lerp(A.amount, B.amount, e)) });
  return one({ ...l, ...base });
}
