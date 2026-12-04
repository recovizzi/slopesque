// The pen's path being drawn (Plume, spec « Plume et points »), a pure state machine in document coordinates: a press
// sets a corner node, dragging from it pulls its two handles (a symmetric node), a press on the first node closes
// the path, a second press at the same place soon after (a double-click) or Entrée leaves it open, Retour arrière
// takes the last node back, Échap drops everything. What it shows (`penShown`): the path so far and the segment to
// the pointer, its nodes; what it gives when it ends: the nodes and whether the path is closed.
import type { PathNode, Pt } from '@slopesque/draw';

export interface PenState {
  nodes: readonly PathNode[];
  /** The button is down: the last node's handles follow the pointer. */
  pulling: boolean;
  /** Where the pointer is (the segment to it is shown), null before it moves. */
  pointer: Pt | null;
  /** The last press: a press near it soon after is a double-click. */
  pressed: { at: Pt; time: number } | null;
}

/** The path the pen gives when it ends (at least two nodes). */
export interface PenDone {
  nodes: PathNode[];
  closed: boolean;
}

export const PEN_IDLE: PenState = { nodes: [], pulling: false, pointer: null, pressed: null };

/** Two presses within this many ms make a double-click. */
export const DOUBLE_MS = 400;

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** The path the nodes make, if they are enough (null: nothing to keep). */
const done = (nodes: readonly PathNode[], closed: boolean): PenDone | null =>
  nodes.length >= 2 ? { nodes: [...nodes], closed } : null;

export const drawing = (s: PenState) => s.nodes.length > 0;

/** The pointer is on the first node with enough nodes to close the path. */
export const closing = (s: PenState, p: Pt | null, tolerance: number) =>
  !!p && s.nodes.length >= 2 && dist(s.nodes[0].p, p) <= tolerance;

/** A press at p (`tolerance`: how near counts as « on » a node, document px). */
export function penDown(
  s: PenState,
  p: Pt,
  o: { time: number; tolerance: number },
): { state: PenState; done: PenDone | null } {
  if (closing(s, p, o.tolerance)) return { state: PEN_IDLE, done: done(s.nodes, true) };
  const twice = s.pressed && o.time - s.pressed.time <= DOUBLE_MS && dist(s.pressed.at, p) <= o.tolerance;
  if (twice && drawing(s)) return { state: PEN_IDLE, done: done(s.nodes, false) };
  const node: PathNode = { p, in: null, out: null, kind: 'corner' };
  return {
    state: { nodes: [...s.nodes, node], pulling: true, pointer: p, pressed: { at: p, time: o.time } },
    done: null,
  };
}

/** The pointer moves: while pulling, the last node's handles (`min`: shorter than this, none: a corner). */
export function penMove(s: PenState, p: Pt, min: number): PenState {
  if (!s.pulling || !drawing(s)) return { ...s, pointer: p };
  const last = s.nodes[s.nodes.length - 1];
  const out = { x: p.x - last.p.x, y: p.y - last.p.y };
  const pulled: PathNode =
    Math.hypot(out.x, out.y) < min
      ? { ...last, in: null, out: null, kind: 'corner' }
      : { ...last, out, in: { x: -out.x, y: -out.y }, kind: 'symmetric' };
  return { ...s, nodes: [...s.nodes.slice(0, -1), pulled], pointer: p };
}

export const penUp = (s: PenState): PenState => (s.pulling ? { ...s, pulling: false } : s);

/** A key: Entrée ends the path open, Retour arrière takes the last node back, Échap drops it; `took`: the key was
 *  the pen's (only while it draws). */
export function penKey(s: PenState, key: string): { state: PenState; done: PenDone | null; took: boolean } {
  if (!drawing(s)) return { state: s, done: null, took: false };
  switch (key) {
    case 'Enter':
      return { state: PEN_IDLE, done: done(s.nodes, false), took: true };
    case 'Backspace': {
      const nodes = s.nodes.slice(0, -1);
      return {
        state: nodes.length ? { ...s, nodes, pulling: false, pressed: null } : PEN_IDLE,
        done: null,
        took: true,
      };
    }
    case 'Escape':
      return { state: PEN_IDLE, done: null, took: true };
    default:
      return { state: s, done: null, took: false };
  }
}

/** What the pen shows: the path so far with the segment to the pointer (to the first node when it would close),
 *  and whether that closes it. */
export function penShown(s: PenState, tolerance: number): { nodes: PathNode[]; closed: boolean } {
  const nodes = [...s.nodes];
  if (!drawing(s) || s.pulling || !s.pointer) return { nodes, closed: false };
  if (closing(s, s.pointer, tolerance)) return { nodes, closed: true };
  return { nodes: [...nodes, { p: s.pointer, in: null, out: null, kind: 'corner' }], closed: false };
}
