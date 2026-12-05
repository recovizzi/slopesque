// The motion of the gliding indicator (glide.tsx; openspec add-draw-app, ui-library « Indicateur qui glisse »), without
// the DOM: from the old choice's box to the new one, each edge on its own curve — the edge ahead (in the move's
// direction) leaves first and arrives quickly, the one behind follows a little later with a slight overshoot, so the
// round stretches on the way like a drop — and the three pieces that draw the box as a pill (two round caps and the
// band between them) with transforms only.

/** A box in the group, in px from its padding box's top left corner. */
export interface Box {
  l: number;
  t: number;
  w: number;
  h: number;
}

/** A CSS cubic-bezier(x1, y1, x2, y2) as a function of progress (0 → 1), solved for x by bisection. */
export function bezier(x1: number, y1: number, x2: number, y2: number): (p: number) => number {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return p => {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    let lo = 0,
      hi = 1,
      t = p;
    for (let i = 0; i < 30; i++) {
      t = (lo + hi) / 2;
      if (at(x1, x2, t) < p) lo = t;
      else hi = t;
    }
    return at(y1, y2, t);
  };
}

const LEAD = { delay: 0, ms: 200, ease: bezier(0.2, 0.8, 0.2, 1) }; // the edge ahead
const LAG = { delay: 30, ms: 340, ease: bezier(0.34, 1.32, 0.64, 1) }; // the edge behind: a little overshoot
/** The whole glide, in ms. */
export const GLIDE_MS = LAG.delay + LAG.ms;
/** The smallest share of its final length the box keeps on the way (the overshoot never folds it). */
const MIN_SHARE = 0.6;

const edge = (from: number, to: number, ms: number, lead: boolean) => {
  const c = lead ? LEAD : LAG;
  return from + (to - from) * c.ease(Math.min(1, Math.max(0, (ms - c.delay) / c.ms)));
};

/** One axis: [start, end] after `ms`, the edge ahead on LEAD, the other on LAG. */
function axis(a0: number, s0: number, a1: number, s1: number, ms: number): [number, number] {
  const d = a1 + s1 / 2 - (a0 + s0 / 2); // > 0: towards the end
  let start = edge(a0, a1, ms, d <= 0),
    end = edge(a0 + s0, a1 + s1, ms, d >= 0);
  const min = Math.min(s0, s1) * MIN_SHARE;
  if (end - start < min) {
    if (d > 0) start = end - min;
    else end = start + min;
  }
  return [start, end];
}

/** The indicator's box `ms` after leaving `from` for `to` (`to` itself once GLIDE_MS is over). */
export function glideAt(from: Box, to: Box, ms: number): Box {
  if (ms >= GLIDE_MS) return to;
  const [l, r] = axis(from.l, from.w, to.l, to.w, ms),
    [t, b] = axis(from.t, from.h, to.t, to.h, ms);
  return { l, t, w: r - l, h: b - t };
}

/** The pieces' transforms drawing `box` as a pill, for pieces `size` px square (the final box's smaller side): the
 *  two caps (circles, scaled evenly), then the band between their centres. */
export function pillTransforms(box: Box, size: number): [string, string, string] {
  const d = Math.min(box.w, box.h),
    k = size > 0 ? d / size : 1,
    across = box.w >= box.h;
  const [tx, ty] = across ? [box.l + box.w - d, box.t] : [box.l, box.t + box.h - d];
  const [bx, by, bw, bh] = across ? [box.l + d / 2, box.t, box.w - d, box.h] : [box.l, box.t + d / 2, box.w, box.h - d];
  const px = (n: number) => `${Math.round(n * 100) / 100}px`,
    n = (v: number) => Math.round(v * 10000) / 10000;
  return [
    `translate(${px(box.l)}, ${px(box.t)}) scale(${n(k)})`,
    `translate(${px(tx)}, ${px(ty)}) scale(${n(k)})`,
    `translate(${px(bx)}, ${px(by)}) scale(${n(size > 0 ? bw / size : 0)}, ${n(size > 0 ? bh / size : 0)})`,
  ];
}

/** The keyframes of each piece for the glide from `from` to `to` (`steps` + 1 frames, evenly spaced). */
export function glideFrames(from: Box, to: Box, steps = 24): [Keyframe[], Keyframe[], Keyframe[]] {
  const size = Math.min(to.w, to.h);
  const out: [Keyframe[], Keyframe[], Keyframe[]] = [[], [], []];
  for (let i = 0; i <= steps; i++) {
    const offset = i / steps,
      pieces = pillTransforms(glideAt(from, to, offset * GLIDE_MS), size);
    pieces.forEach((transform, p) => out[p].push({ offset, transform }));
  }
  return out;
}
