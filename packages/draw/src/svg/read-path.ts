// Reading an SVG's geometry into our paths (openspec add-draw-app, « Importer, coller, déposer »: an SVG becomes vector
// layers, never an image). Pure: the editor walks the sanitised tree and hands each element's attributes here (the
// shapes and transforms: read-shapes.ts). Path data (`d`: every command, absolute and relative; quadratics and arcs
// written as cubics). Our nodes keep their handles relative to their point; a closed subpath whose last point is its
// first one ends on that node.
import { rad } from '../geometry/matrix.js';
import type { PathNode, Pt, Subpath } from '../types.js';

const EPS = 1e-9;
const NUMBER = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/;
const ARGS: Readonly<Record<string, number>> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

/** The numbers of a list (`points`, a transform's arguments): separated by spaces or commas. */
export function numberList(s: string): number[] {
  const out: number[] = [];
  let rest = s.trim();
  while (rest) {
    const m = NUMBER.exec(rest);
    if (!m) break;
    out.push(Number(m[0]));
    rest = rest.slice(m[0].length).replace(/^[\s,]+/, '');
  }
  return out;
}

/** The path data as commands and their numbers (an arc's flags read one digit each: « a1 1 0 01 5 5 »). Stops at the
 *  first error, keeping what came before (the SVG rule). */
function tokens(d: string): { cmd: string; args: number[] }[] {
  const out: { cmd: string; args: number[] }[] = [];
  let i = 0;
  const skip = () => {
    while (i < d.length && /[\s,]/.test(d[i]!)) i++;
  };
  skip();
  while (i < d.length) {
    const cmd = d[i]!;
    const n = ARGS[cmd.toLowerCase()];
    if (n === undefined) break;
    i++;
    skip();
    if (n === 0) {
      out.push({ cmd, args: [] });
      continue;
    }
    // repeated argument groups (« L 1 2 3 4 »): one command each; after a move, they are lines
    let first = true;
    for (;;) {
      const args: number[] = [];
      for (let k = 0; k < n; k++) {
        if (cmd.toLowerCase() === 'a' && (k === 3 || k === 4)) {
          if (d[i] !== '0' && d[i] !== '1') return out;
          args.push(Number(d[i]));
          i++;
        } else {
          const m = NUMBER.exec(d.slice(i));
          if (!m) return out; // an error: what came before is kept
          args.push(Number(m[0]));
          i += m[0].length;
        }
        skip();
      }
      out.push({ cmd: first ? cmd : cmd === 'M' ? 'L' : cmd === 'm' ? 'l' : cmd, args });
      first = false;
      if (!NUMBER.test(d.slice(i))) break;
    }
  }
  return out;
}

const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
export const node = (p: Pt): PathNode => ({ p, in: null, out: null, kind: 'corner' });
const handle = (v: Pt) => (Math.abs(v.x) < EPS && Math.abs(v.y) < EPS ? null : v);

/** The cubics of an elliptical arc from `p0` to `p` (SVG's endpoint parameters), each at most a quarter turn. */
function arcCubics(p0: Pt, a: number[], p: Pt): [Pt, Pt, Pt][] {
  let rx = Math.abs(a[0]!),
    ry = Math.abs(a[1]!);
  const phi = rad(a[2]!),
    large = a[3] === 1,
    sweep = a[4] === 1;
  if ((p0.x === p.x && p0.y === p.y) || !rx || !ry) return [[p0, p, p]];
  const cos = Math.cos(phi),
    sin = Math.sin(phi);
  const dx = (p0.x - p.x) / 2,
    dy = (p0.y - p.y) / 2;
  const x1 = cos * dx + sin * dy,
    y1 = -sin * dx + cos * dy;
  const lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cx1 = (k * rx * y1) / ry,
    cy1 = (-k * ry * x1) / rx;
  const cx = cos * cx1 - sin * cy1 + (p0.x + p.x) / 2,
    cy = sin * cx1 + cos * cy1 + (p0.y + p.y) / 2;
  const angle = (ux: number, uy: number, vx: number, vy: number) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = angle(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
  let dt = angle((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  else if (sweep && dt < 0) dt += 2 * Math.PI;
  const parts = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-6));
  const step = dt / parts,
    h = (4 / 3) * Math.tan(step / 4);
  const at = (t: number) => ({
    x: cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin,
    y: cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos,
  });
  const d = (t: number) => ({
    x: -rx * Math.sin(t) * cos - ry * Math.cos(t) * sin,
    y: -rx * Math.sin(t) * sin + ry * Math.cos(t) * cos,
  });
  const out: [Pt, Pt, Pt][] = [];
  for (let i = 0; i < parts; i++) {
    const a0 = t1 + i * step,
      a1 = a0 + step;
    const s = at(a0),
      e = i === parts - 1 ? p : at(a1),
      ds = d(a0),
      de = d(a1);
    out.push([{ x: s.x + h * ds.x, y: s.y + h * ds.y }, { x: e.x - h * de.x, y: e.y - h * de.y }, e]);
  }
  return out;
}

/** Builds subpaths node by node. */
class Builder {
  readonly subs: Subpath[] = [];
  private nodes: PathNode[] = [];
  private start: Pt = { x: 0, y: 0 };

  get current(): Pt {
    return this.nodes.at(-1)?.p ?? this.start;
  }
  move(p: Pt) {
    this.flush();
    this.start = p;
    this.nodes = [node(p)];
  }
  private ensure() {
    if (!this.nodes.length) this.nodes = [node(this.start)];
  }
  line(p: Pt) {
    this.ensure();
    this.nodes.push(node(p));
  }
  cubic(c1: Pt, c2: Pt, p: Pt) {
    this.ensure();
    const last = this.nodes.at(-1)!;
    this.nodes[this.nodes.length - 1] = { ...last, out: handle(sub(c1, last.p)) };
    this.nodes.push({ ...node(p), in: handle(sub(c2, p)) });
  }
  close() {
    if (!this.nodes.length) return;
    const first = this.nodes[0]!,
      last = this.nodes.at(-1)!;
    if (this.nodes.length > 1 && Math.abs(first.p.x - last.p.x) < EPS && Math.abs(first.p.y - last.p.y) < EPS) {
      this.nodes.pop();
      this.nodes[0] = { ...first, in: last.in };
    }
    this.subs.push({ nodes: smooth(this.nodes), closed: true });
    this.nodes = [];
  }
  flush() {
    if (this.nodes.length > 1) this.subs.push({ nodes: smooth(this.nodes), closed: false });
    this.nodes = [];
  }
}

/** A node whose two handles are on one line, opposite: smooth (the Points tool keeps them aligned). */
const smooth = (nodes: PathNode[]): PathNode[] =>
  nodes.map(n => {
    if (!n.in || !n.out) return n;
    const cross = n.in.x * n.out.y - n.in.y * n.out.x,
      dot = n.in.x * n.out.x + n.in.y * n.out.y;
    const scale = Math.hypot(n.in.x, n.in.y) * Math.hypot(n.out.x, n.out.y);
    return dot < 0 && Math.abs(cross) <= 1e-3 * scale ? { ...n, kind: 'smooth' } : n;
  });

/** An SVG path's data as subpaths (absolute coordinates, cubic segments). */
export function parsePathData(d: string): Subpath[] {
  const b = new Builder();
  let last: { cmd: string; c: Pt } | null = null; // the previous control point (S, T reflect it)
  for (const { cmd, args: a } of tokens(d)) {
    const rel = cmd === cmd.toLowerCase(),
      c = cmd.toLowerCase(),
      o = rel ? b.current : { x: 0, y: 0 };
    const pt = (i: number): Pt => ({ x: o.x + a[i]!, y: o.y + a[i + 1]! });
    const from = b.current;
    let control: Pt | null = null;
    if (c === 'm') b.move(pt(0));
    else if (c === 'l') b.line(pt(0));
    else if (c === 'h') b.line({ x: (rel ? from.x : 0) + a[0]!, y: from.y });
    else if (c === 'v') b.line({ x: from.x, y: (rel ? from.y : 0) + a[0]! });
    else if (c === 'c' || c === 's') {
      const reflected: Pt =
        last && 'cs'.includes(last.cmd) ? { x: 2 * from.x - last.c.x, y: 2 * from.y - last.c.y } : from;
      const c1 = c === 'c' ? pt(0) : reflected,
        c2 = c === 'c' ? pt(2) : pt(0),
        p = c === 'c' ? pt(4) : pt(2);
      b.cubic(c1, c2, p);
      control = c2;
    } else if (c === 'q' || c === 't') {
      const q: Pt =
        c === 'q'
          ? pt(0)
          : last && 'qt'.includes(last.cmd)
            ? { x: 2 * from.x - last.c.x, y: 2 * from.y - last.c.y }
            : from;
      const p = c === 'q' ? pt(2) : pt(0);
      b.cubic(
        { x: from.x + (2 / 3) * (q.x - from.x), y: from.y + (2 / 3) * (q.y - from.y) },
        { x: p.x + (2 / 3) * (q.x - p.x), y: p.y + (2 / 3) * (q.y - p.y) },
        p,
      );
      control = q;
    } else if (c === 'a') {
      const p = pt(5);
      for (const [c1, c2, e] of arcCubics(from, a, p)) b.cubic(c1, c2, e);
    } else if (c === 'z') b.close();
    last = control ? { cmd: c, c: control } : null;
  }
  b.flush();
  return b.subs;
}
