// A layer's pose (openspec add-draw-motion, design.md § 1, § 5): its transform, its opacity and the fields of its
// kind that evolve, as a step of its evolution holds them. A layer with an evolution REFLECTS its first step (« Début »:
// its evolving fields are `motion.keys[0].pose`'s), so code that reads a layer without knowing the motion sees a
// coherent state; `posed` writes a pose's fields on a layer (the reflection, a frame's state), `poseOf` reads them.
import { shapeSubpaths } from '../geometry/shape-path.js';
import type { Id, Layer, Motion, Pose, TextMode } from '../types.js';

/** The layer's pose: its evolving fields as they are (a text's with `mode`, the mode of the passage it starts). */
export function poseOf(l: Layer, mode: TextMode = 'auto'): Pose {
  const { t, opacity } = l;
  switch (l.kind) {
    case 'vector':
      return { kind: 'vector', t, opacity, items: l.items };
    case 'shape': {
      const { shape, w, h, corner, sides, inner, fill, stroke } = l;
      return { kind: 'shape', t, opacity, shape, w, h, corner, sides, inner, fill, stroke };
    }
    case 'text': {
      const { text, font, size, weight, italic, align, lineHeight, boxWidth, fill, stroke } = l;
      return {
        kind: 'text',
        t,
        opacity,
        text,
        font,
        size,
        weight,
        italic,
        align,
        lineHeight,
        boxWidth,
        fill,
        stroke,
        mode,
      };
    }
    case 'zone':
      return { kind: 'zone', t, opacity, amount: l.amount };
    case 'ink':
      return { kind: 'ink', t, opacity };
    case 'image':
      return { kind: 'image', t, opacity };
    case 'frames':
      return { kind: 'frames', t, opacity };
    case 'comp':
      return { kind: 'comp', t, opacity };
  }
}

/** The layer with the pose's evolving fields (a pose of another kind: the layer as it is). Its other fields — mask,
 *  effects, strokes, cells, layers, name, lock, span, motion — are kept. */
export function posed(l: Layer, p: Pose): Layer {
  const base = { t: p.t, opacity: p.opacity };
  if (l.kind === 'vector' && p.kind === 'vector') return { ...l, ...base, items: p.items };
  if (l.kind === 'shape' && p.kind === 'shape') {
    const { kind: _k, ...fields } = p;
    return { ...l, ...fields };
  }
  if (l.kind === 'text' && p.kind === 'text') {
    const { kind: _k, mode: _m, ...fields } = p;
    return { ...l, ...fields };
  }
  if (l.kind === 'zone' && p.kind === 'zone') return { ...l, ...base, amount: p.amount };
  return p.kind === l.kind ? { ...l, ...base } : l;
}

/** Two JSON values alike (key order aside). */
export function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => sameJson(x, b[i]));
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  const ob = b as Record<string, unknown>;
  const oa = a as Record<string, unknown>;
  return ka.length === kb.length && ka.every(k => Object.hasOwn(ob, k) && sameJson(oa[k], ob[k]));
}

/** Does the layer reflect its first step (always, without an evolution)? */
export function reflectsStart(l: Layer): boolean {
  const start = l.motion?.keys[0]?.pose;
  if (!start) return true;
  return start.kind === l.kind && sameJson(poseOf(l, start.kind === 'text' ? start.mode : 'auto'), start);
}

/** A shape's pose as a vector's: its own path (id: the layer's, as the Points tool names it), same place and paints.
 *  A shape edited with the Points tool on a step becomes a vector at EVERY step (design.md § 5.3). */
export function vectorPose(p: Pose, id: Id): Pose {
  if (p.kind !== 'shape') return p;
  const items = [{ id, subpaths: shapeSubpaths(p), fill: p.fill, stroke: p.stroke, rule: 'nonzero' as const }];
  return { kind: 'vector', t: p.t, opacity: p.opacity, items };
}

/** The layer as the kind `kind` between a shape and a vector (its base kept, its own fields left for the pose to
 *  write: a shape's and a vector's poses hold them all); any other kind as it is. */
function asKind(l: Layer, kind: Pose['kind']): Layer {
  if (l.kind === kind || (l.kind !== 'shape' && l.kind !== 'vector')) return l;
  const { id, name, hidden, locked, opacity, t, mask, effects, span, motion } = l;
  const base = { id, name, hidden, locked, opacity, t, mask, effects, span, motion };
  if (kind === 'vector') return { ...base, kind, items: [] };
  if (kind !== 'shape') return l;
  return { ...base, kind, shape: 'rect', w: 0, h: 0, corner: 0, sides: 3, inner: 1, fill: null, stroke: null };
}

/** The layer with this evolution, reflecting its first step (design.md § 1, invariant 4: its evolving fields are the
 *  « Début »'s, its kind the steps'); null: no evolution, the layer as it is. The one function that writes both. */
export function withMotion(l: Layer, motion: Motion | null): Layer {
  if (!motion) return l.motion ? { ...l, motion: null } : l;
  const start = motion.keys[0].pose;
  return posed({ ...asKind(l, start.kind), motion }, start);
}
