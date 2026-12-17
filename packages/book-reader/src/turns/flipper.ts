// The leaves in motion (spec § 4.4.4, T-036…T-039), pure: which leaves turn, where the pointer of each is, their
// progress. A turn lives in its leaf's frame — the leaf at rest over x ∈ [0, width], its grab G and its pointer T —
// mirrored when it turns back (left to right). Motions: held by a hand (drag: T follows the hand's target, critically
// damped — no jump on a small move), automatic (an arc of Bézier, click and keys), a spring (released), a peel (a
// corner lifted under the mouse). At most `maxConcurrent` turns at once; the
// next ones wait in a queue and every turn speeds up while others wait. Events tell the host when a turn passes its
// half (the spread changes there), lands, or comes back.
import { bezier2, clamp, dist, easeInOutCubic, smoothDamp, type Vec2 } from '../math.js';
import { progressOf } from '../curl/curl.js';

export type Dir = 1 | -1;

export type Motion =
  | { kind: 'drag'; goal: Vec2; v: Vec2 }
  | { kind: 'auto'; t: number; ms: number; from: Vec2; ctrl: Vec2; to: Vec2 }
  | { kind: 'spring'; to: Vec2; v: Vec2; complete: boolean }
  | { kind: 'peel'; amount: number; goal: 0 | 1; corner: Vec2; offset: Vec2 };

export interface Turn {
  leaf: number;
  dir: Dir;
  G: Vec2;
  T: Vec2;
  motion: Motion;
  /** Past its half (the spread it shows has changed). */
  half: boolean;
}

export type FlipEvent =
  | { type: 'half'; leaf: number; dir: Dir }
  | { type: 'unhalf'; leaf: number; dir: Dir }
  | { type: 'land'; leaf: number; dir: Dir }
  | { type: 'back'; leaf: number; dir: Dir };

export interface FlipSettings {
  leaves: number;
  /** A leaf's width and height in its frame (boards overhang). */
  size: (leaf: number) => { w: number; h: number };
  autoFlipMs: number;
  stiffness: number;
  damping: number;
  completeThreshold: number;
  /** In widths per second, toward the turn. */
  flickVelocity: number;
  maxConcurrent: number;
  autoGrab: 'edge' | 'corner';
  /** The rise of an automatic turn's arc, in heights of the leaf (none under « reduce motion »). */
  arc: number;
  hoverPeelRatio: number;
  hoverMs: number;
  /** The smoothing of a held page's follow of the hand (0: at once). */
  followMs: number;
}

export interface Flipper {
  /** Leaves at rest on the left. */
  left: number;
  turns: Turn[];
  queue: Dir[];
}

export const newFlipper = (left: number): Flipper => ({ left, turns: [], queue: [] });

/** A turn's progress (its grab toward its mirror). */
export const turnProgress = (t: Turn): number => progressOf(t.G, t.T);

/** The spread shown: the leaves on the left, plus the turns past their half. */
export const shownPosition = (f: Flipper): number =>
  f.left + f.turns.reduce((s, t) => s + (t.half && t.motion.kind !== 'peel' ? t.dir : 0), 0);

const moving = (f: Flipper) => f.turns.filter(t => t.motion.kind !== 'peel');

/** The leaf the next turn in this direction takes: the top of its side, past those already turning. */
function nextLeaf(f: Flipper, dir: Dir, leaves: number): number | null {
  const same = moving(f).filter(t => t.dir === dir).length;
  const leaf = dir === 1 ? f.left + same : f.left - 1 - same;
  return leaf >= 0 && leaf < leaves ? leaf : null;
}

const grabOf = (s: FlipSettings, leaf: number): Vec2 => {
  const { w, h } = s.size(leaf);
  return { x: w, y: s.autoGrab === 'corner' ? 0.85 * h : h / 2 };
};

function autoMotion(s: FlipSettings, leaf: number, from: Vec2, G: Vec2): Motion {
  const { h } = s.size(leaf);
  const to = { x: -G.x, y: G.y };
  // a light rise in the middle of the arc
  const ctrl = { x: 0, y: Math.max(from.y, G.y) + s.arc * h };
  const covered = clamp(progressOf(G, from), 0, 1);
  return { kind: 'auto', t: 0, ms: s.autoFlipMs * (1 - covered * 0.8), from, ctrl, to };
}

/** A turn asked by a click or a key: started, or queued behind the others. */
export function requestTurn(f: Flipper, s: FlipSettings, dir: Dir): Flipper {
  const others = moving(f);
  const opposite = others.some(t => t.dir !== dir);
  if (opposite || others.length >= s.maxConcurrent || f.queue.length > 0) return { ...f, queue: [...f.queue, dir] };
  const leaf = nextLeaf(f, dir, s.leaves);
  if (leaf === null) return f;
  const peeled = f.turns.find(t => t.leaf === leaf && t.motion.kind === 'peel');
  const G = peeled ? peeled.G : grabOf(s, leaf);
  const from = peeled ? peeled.T : G;
  const turn: Turn = { leaf, dir, G, T: from, motion: autoMotion(s, leaf, from, G), half: false };
  return { ...f, turns: [...f.turns.filter(t => t !== peeled && t.motion.kind !== 'peel'), turn] };
}

/** A hand takes the top leaf of a side, by its edge at the hand's height (`edgeGrab`): only when nothing else moves. */
export function startDrag(f: Flipper, s: FlipSettings, dir: Dir, G: Vec2): Flipper {
  if (moving(f).length > 0) return f;
  const leaf = nextLeaf(f, dir, s.leaves);
  if (leaf === null) return f;
  const peeled = f.turns.find(t => t.leaf === leaf && t.motion.kind === 'peel');
  // a peeled corner keeps its lift: the hand takes the corner where it is
  const turn: Turn = peeled
    ? { ...peeled, motion: { kind: 'drag', goal: peeled.T, v: { x: 0, y: 0 } } }
    : { leaf, dir, G, T: G, motion: { kind: 'drag', goal: G, v: { x: 0, y: 0 } }, half: false };
  return { left: f.left, queue: [], turns: [turn] };
}

export const dragging = (f: Flipper): Turn | undefined => f.turns.find(t => t.motion.kind === 'drag');

/** The held turn's target from the hand (leaf frame): T follows it in `stepFlipper`. */
export const dragTo = (f: Flipper, goal: Vec2): Flipper => ({
  ...f,
  turns: f.turns.map(t => (t.motion.kind === 'drag' ? { ...t, motion: { ...t.motion, goal } } : t)),
});

/** The held turn has caught up with the hand. */
export const caughtUp = (t: Turn): boolean =>
  t.motion.kind !== 'drag' || (dist(t.T, t.motion.goal) < 1e-3 && Math.hypot(t.motion.v.x, t.motion.v.y) < 1e-2);

/** Let go, with the hand's speed (leaf frame, cm/s): the turn ends if past its half or flicked, else comes back. */
export function release(f: Flipper, s: FlipSettings, v: Vec2): Flipper {
  return {
    ...f,
    turns: f.turns.map(t => {
      if (t.motion.kind !== 'drag') return t;
      const { w } = s.size(t.leaf);
      const complete = turnProgress(t) > s.completeThreshold || v.x < -s.flickVelocity * w;
      return { ...t, motion: { kind: 'spring', to: complete ? { x: -t.G.x, y: t.G.y } : t.G, v, complete } };
    }),
  };
}

/** The held turn given up (a second finger): it comes back. */
export const cancelDrag = (f: Flipper, s: FlipSettings): Flipper =>
  release(f, { ...s, completeThreshold: 2, flickVelocity: Infinity }, { x: 0, y: 0 });

/** A corner lifted under the mouse (leaf frame), or let down (`null`). */
export function peel(f: Flipper, s: FlipSettings, at: { dir: Dir; corner: Vec2 } | null): Flipper {
  const busy = moving(f).length > 0;
  let turns = f.turns.map(t =>
    t.motion.kind === 'peel' && (!at || t.dir !== at.dir || dist(t.motion.corner, at.corner) > 1e-9)
      ? { ...t, motion: { ...t.motion, goal: 0 as const } }
      : t,
  );
  if (at && !busy) {
    const leaf = nextLeaf(f, at.dir, s.leaves);
    const has = turns.find(t => t.leaf === leaf && t.motion.kind === 'peel');
    if (leaf !== null && has)
      turns = turns.map(t => (t === has && t.motion.kind === 'peel' ? { ...t, motion: { ...t.motion, goal: 1 } } : t));
    else if (leaf !== null && !turns.some(t => t.leaf === leaf)) {
      const { w } = s.size(leaf);
      const d = s.hoverPeelRatio * w;
      const down = at.corner.y > s.size(leaf).h / 2 ? -1 : 1;
      const motion: Motion = {
        kind: 'peel',
        amount: 0,
        goal: 1,
        corner: at.corner,
        offset: { x: -d, y: down * d * 0.35 },
      };
      turns = [...turns, { leaf, dir: at.dir, G: at.corner, T: at.corner, motion, half: false }];
    }
  }
  return { ...f, turns };
}

/** The motions advanced by `ms`: the turns that land or come back leave the list, the queue starts the next ones. */
export function stepFlipper(f: Flipper, s: FlipSettings, ms: number): { flipper: Flipper; events: FlipEvent[] } {
  const events: FlipEvent[] = [];
  const speed = 1 + 0.5 * f.queue.length;
  let left = f.left;
  const kept: Turn[] = [];
  for (const t of f.turns) {
    const next = advance(t, s, ms, speed);
    const p = turnProgress(next);
    if (next.motion.kind !== 'peel') {
      if (!t.half && p >= 0.5) events.push({ type: 'half', leaf: t.leaf, dir: t.dir });
      if (t.half && p < 0.5) events.push({ type: 'unhalf', leaf: t.leaf, dir: t.dir });
    }
    const half = next.motion.kind !== 'peel' && p >= 0.5;
    const done = settled(next);
    if (done === 'land') {
      left += t.dir;
      events.push({ type: 'land', leaf: t.leaf, dir: t.dir });
    } else if (done === 'back') {
      if (next.motion.kind !== 'peel') events.push({ type: 'back', leaf: t.leaf, dir: t.dir });
    } else kept.push({ ...next, half });
  }
  let flipper: Flipper = { left, turns: kept, queue: [] };
  for (const dir of f.queue) flipper = requestTurn(flipper, s, dir);
  return { flipper, events };
}

function advance(t: Turn, s: FlipSettings, ms: number, speed: number): Turn {
  const m = t.motion;
  if (m.kind === 'drag') {
    if (s.followMs <= 0) return { ...t, T: m.goal };
    const x = smoothDamp(t.T.x, m.goal.x, m.v.x, s.followMs, ms);
    const y = smoothDamp(t.T.y, m.goal.y, m.v.y, s.followMs, ms);
    return { ...t, T: { x: x.value, y: y.value }, motion: { ...m, v: { x: x.velocity, y: y.velocity } } };
  }
  if (m.kind === 'auto') {
    const time = Math.min(m.ms, m.t + ms * speed);
    return { ...t, T: bezier2(m.from, m.ctrl, m.to, easeInOutCubic(time / m.ms)), motion: { ...m, t: time } };
  }
  if (m.kind === 'peel') {
    const step = ms / s.hoverMs;
    const amount = m.goal === 1 ? Math.min(1, m.amount + step) : Math.max(0, m.amount - step);
    const e = easeInOutCubic(amount);
    return { ...t, T: { x: m.corner.x + m.offset.x * e, y: m.corner.y + m.offset.y * e }, motion: { ...m, amount } };
  }
  // a damped spring on T, in small steps
  let T = t.T;
  let v = m.v;
  for (let left = ms / 1000; left > 1e-9;) {
    const dt = Math.min(left, 1 / 240);
    const ax = -s.stiffness * (T.x - m.to.x) - s.damping * v.x;
    const ay = -s.stiffness * (T.y - m.to.y) - s.damping * v.y;
    v = { x: v.x + ax * dt, y: v.y + ay * dt };
    T = { x: T.x + v.x * dt, y: T.y + v.y * dt };
    left -= dt;
  }
  return { ...t, T, motion: { ...m, v } };
}

/** A motion over: landed on the other side, or back at rest. */
function settled(t: Turn): 'land' | 'back' | null {
  const m = t.motion;
  if (m.kind === 'auto') return m.t >= m.ms ? 'land' : null;
  if (m.kind === 'peel') return m.goal === 0 && m.amount <= 0 ? 'back' : null;
  if (m.kind === 'spring') {
    // a twentieth of a millimetre away, too slow to see: its last step no larger than the ones before
    const near = dist(t.T, m.to) < 0.005 && Math.hypot(m.v.x, m.v.y) < 0.3;
    return near ? (m.complete ? 'land' : 'back') : null;
  }
  return null;
}

/** Nothing moves: no turn, no queue. */
export const flipperIdle = (f: Flipper): boolean => f.turns.length === 0 && f.queue.length === 0;
