// « Combiner » (spec « Mixer, combiner, pixelliser »; design.md § 8): union, subtraction, intersection, exclusion of
// the chosen vectors, by paper.js (MIT; `paper-core`: no PaperScript, so no eval — the extension's CSP holds), loaded
// on demand the first time and only here (the editor's geometry: scripts/draw-boundaries.mjs). The model plans it
// (`planMix(…, { op })`: each source's paths on the board, bottom first) and takes the single path back
// (`applyBoolean`). Our paths ↔ paper's: a node's handles are relative to its point on both sides; a source is the
// union of its paths (each a compound path with its fill rule); an open subpath counts when its path is filled (the
// fill closes it), not when it is only stroked (a line has no area). Back from paper, a node's kind is read from its
// handles (aligned: smooth, of one length too: symmetric; else a corner).
import type { BooleanInput, BooleanOp, NodeKind, Path, PathNode, Pt, Subpath } from '@slopesque/draw';
import type PaperCore from 'paper/dist/paper-core';

type Paper = typeof PaperCore;
type Item = paper.PathItem;

/** paper.js's method for each way of combining: the bottom first, each next source applied to the result. */
const METHODS = { union: 'unite', subtract: 'subtract', intersect: 'intersect', exclude: 'exclude' } as const;

let loading: Promise<Paper> | null = null;

/** paper-core, loaded once, with a project of its own (paper.js makes its items in one). */
export function loadPaper(): Promise<Paper> {
  loading ??= import('paper/dist/paper-core').then(m => {
    const P = m.default;
    P.setup(new P.Size(1, 1));
    return P;
  });
  return loading;
}

const round = (v: number) => Math.round(v * 1000) / 1000;
const pt = (p: { x: number; y: number }): Pt => ({ x: round(p.x), y: round(p.y) });
const EPS = 1e-3;

/** A node's kind from its handles (relative to it): opposite and aligned → smooth (symmetric when of one length). */
export function kindOf(handleIn: Pt | null, handleOut: Pt | null): NodeKind {
  if (!handleIn || !handleOut) return 'corner';
  const a = Math.hypot(handleIn.x, handleIn.y);
  const b = Math.hypot(handleOut.x, handleOut.y);
  if (a < EPS || b < EPS) return 'corner';
  const cross = (handleIn.x * handleOut.y - handleIn.y * handleOut.x) / (a * b);
  const dot = handleIn.x * handleOut.x + handleIn.y * handleOut.y;
  if (Math.abs(cross) > 1e-3 || dot >= 0) return 'corner';
  return Math.abs(a - b) < 1e-2 * Math.max(a, b) ? 'symmetric' : 'smooth';
}

/** The subpaths of a path that have an area (see the head comment), closed. */
const areas = (p: Path): Subpath[] =>
  p.subpaths.filter(s => s.nodes.length > 1 && (s.closed || p.fill !== null)).map(s => ({ ...s, closed: true }));

/** One of our paths as a paper.js compound path (its fill rule kept); null: no area. */
export function toPaper(P: Paper, p: Path): Item | null {
  const subs = areas(p);
  if (!subs.length) return null;
  const point = (q: Pt | null) => (q ? new P.Point(q.x, q.y) : undefined);
  const children = subs.map(
    s =>
      new P.Path({
        segments: s.nodes.map(n => new P.Segment(new P.Point(n.p.x, n.p.y), point(n.in), point(n.out))),
        closed: true,
        insert: false,
      }),
  );
  return new P.CompoundPath({ children, fillRule: p.rule, insert: false });
}

/** A source (its paths united) as one paper.js item; null: no area. */
function sourceItem(P: Paper, paths: readonly Path[]): Item | null {
  let acc: Item | null = null;
  for (const p of paths) {
    const item = toPaper(P, p);
    if (item) acc = acc ? acc.unite(item, { insert: false }) : item;
  }
  return acc;
}

const handle = (h: paper.Point): Pt | null => (Math.abs(h.x) < EPS && Math.abs(h.y) < EPS ? null : pt(h));

/** paper.js's result as our subpaths and fill rule. */
export function fromPaper(item: Item): Pick<Path, 'subpaths' | 'rule'> {
  const parts =
    item.className === 'CompoundPath' ? ((item as paper.CompoundPath).children as paper.Path[]) : [item as paper.Path];
  const subpaths = parts
    .filter(c => c.segments.length > 1)
    .map(c => ({
      closed: c.closed,
      nodes: c.segments.map((s): PathNode => {
        const hin = handle(s.handleIn);
        const hout = handle(s.handleOut);
        return { p: pt(s.point), in: hin, out: hout, kind: kindOf(hin, hout) };
      }),
    }));
  return { subpaths, rule: item.fillRule === 'evenodd' ? 'evenodd' : 'nonzero' };
}

/** The sources combined with paper.js already loaded (bottom first: « Soustraire » takes the ones above from the
 *  bottom one); no subpath when nothing is left. */
export function combineWith(P: Paper, op: BooleanOp, inputs: readonly BooleanInput[]): Pick<Path, 'subpaths' | 'rule'> {
  try {
    let acc: Item | null = null;
    for (const input of inputs) {
      const item = sourceItem(P, input.paths);
      if (!item) {
        if (op === 'intersect') return { subpaths: [], rule: 'nonzero' };
        continue;
      }
      acc = acc ? acc[METHODS[op]](item, { insert: false }) : item;
    }
    return acc ? fromPaper(acc) : { subpaths: [], rule: 'nonzero' };
  } finally {
    P.project.clear();
  }
}

/** The sources combined (paper.js loaded on demand). */
export const combine = async (op: BooleanOp, inputs: readonly BooleanInput[]) =>
  combineWith(await loadPaper(), op, inputs);
