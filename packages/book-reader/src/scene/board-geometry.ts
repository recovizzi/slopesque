// A board of the cover (T-006, T-025): a slab with rounded corners and softly rounded edges, its outer face at z = tc
// (the cover), its inner face at z = 0 (the endpaper is glued over it, leaving the turned-in band of the cover
// visible), the binding along x = 0. Its UVs map the cover's surface texture — the face, then the wrap folding over
// the three free edges (the board's thickness) and onto the inner band — as `coverMarks` (packages/book) draws it:
// a point of the face goes to its place on the surface, a point past the face's edge goes along the outward normal by
// the distance travelled over the edge. The spine side (x = 0) has no wrap.
import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from 'three';
import type { BookDims } from '../book/layout.js';

export interface BoardUv {
  /** The cover's surface, cm: the face's size and the wrap beyond its three free edges. */
  faceW: number;
  faceH: number;
  wrap: number;
  /** The wrap's part on the board's edge (its printed thickness, cm). */
  edge: number;
  /** The front cover's spine is on its left; the back cover's on its right (mirror). */
  back: boolean;
}

/** The outline of the board, counter-clockwise from the binding's bottom: corners rounded on the free side. */
function outline(w: number, h: number, r: number, steps: number): { p: Vector2; n: Vector2 }[] {
  const pts: { p: Vector2; n: Vector2 }[] = [];
  const corner = (cx: number, cy: number, a0: number) => {
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (i / steps) * (Math.PI / 2);
      const n = new Vector2(Math.cos(a), Math.sin(a));
      pts.push({ p: new Vector2(cx + r * n.x, cy + r * n.y), n });
    }
  };
  const y0 = -h / 2;
  const y1 = h / 2;
  pts.push({ p: new Vector2(0, y0), n: new Vector2(0, -1) });
  corner(w - r, y0 + r, -Math.PI / 2);
  corner(w - r, y1 - r, 0);
  pts.push({ p: new Vector2(0, y1), n: new Vector2(0, 1) });
  pts.push({ p: new Vector2(0, y1), n: new Vector2(-1, 0) });
  pts.push({ p: new Vector2(0, y0), n: new Vector2(-1, 0) });
  return pts;
}

/** The surface UV of a point of the face (board frame, cm) moved `out` cm along the outward normal `n`. */
function wrapUv(u: BoardUv, x: number, y: number, nx: number, ny: number, out: number): [number, number] {
  const sx = (u.back ? -1 : 1) * (x + nx * out);
  const sy = y + ny * out;
  const W = u.faceW + u.wrap;
  const H = u.faceH + 2 * u.wrap;
  // front: the face spans [0, faceW] from the spine; back: mirrored, the wrap on the left of the surface
  const px = u.back ? u.wrap + u.faceW + sx : sx;
  const py = u.wrap + u.faceH / 2 + sy;
  return [Math.min(1, Math.max(0, px / W)), Math.min(1, Math.max(0, py / H))];
}

/** The board's geometry: `edgeSteps` for the rounding of its edges, `cornerSteps` for its corners. */
export function boardGeometry(d: BookDims, uv: BoardUv, cornerSteps = 6, edgeSteps = 3): BufferGeometry {
  const w = d.boardW;
  const h = d.boardH;
  const tc = d.tc;
  const re = Math.min(tc / 2, 0.08);
  const ring = outline(w, h, Math.min(d.rc, w / 4, h / 4), cornerSteps);
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const vertex = (x: number, y: number, z: number, n: [number, number, number], t: [number, number]) => {
    pos.push(x, y, z);
    nor.push(...n);
    uvs.push(...t);
    return pos.length / 3 - 1;
  };
  // the edge's profile, from the outer face (z = tc) around to the inner face (z = 0): quarter circles of radius re
  const profile: { inset: number; z: number; nz: number; nr: number; travel: number }[] = [];
  for (let i = 0; i <= edgeSteps; i++) {
    const a = (i / edgeSteps) * (Math.PI / 2);
    profile.push({
      inset: re - re * Math.sin(a),
      z: tc - re + re * Math.cos(a),
      nz: Math.cos(a),
      nr: Math.sin(a),
      travel: re * a,
    });
  }
  for (let i = 0; i <= edgeSteps; i++) {
    const a = (i / edgeSteps) * (Math.PI / 2);
    profile.push({
      inset: re - re * Math.cos(a),
      z: re - re * Math.sin(a),
      nz: -Math.sin(a),
      nr: Math.cos(a),
      travel: re * (Math.PI / 2) + (tc - 2 * re) + re * a,
    });
  }
  const edgeLength = profile[profile.length - 1]!.travel;
  // the side walls: one column of the profile per point of the outline
  const columns = ring.map(({ p, n }) =>
    profile.map(q => {
      const x = p.x - n.x * q.inset;
      const y = p.y - n.y * q.inset;
      const out = (q.travel / edgeLength) * uv.edge;
      const spine = p.x === 0 && n.x < 0;
      const t = spine ? wrapUv(uv, 0, y, 0, 0, 0) : wrapUv(uv, p.x, p.y, n.x, n.y, out);
      return vertex(x, y, q.z, [n.x * q.nr, n.y * q.nr, q.nz], t);
    }),
  );
  for (let i = 0; i < ring.length - 1; i++)
    for (let j = 0; j < profile.length - 1; j++) {
      const a = columns[i]![j]!;
      const b = columns[i + 1]![j]!;
      const c = columns[i + 1]![j + 1]!;
      const e = columns[i]![j + 1]!;
      index.push(a, e, b, b, e, c);
    }
  // the two faces, on the outline inset by the edge's rounding
  const flat = ring
    .filter((_, i) => i < ring.length - 2)
    .map(({ p, n }) => new Vector2(p.x - n.x * re, p.y - n.y * re));
  const tris = ShapeUtils.triangulateShape(flat, []);
  const top = flat.map(p => vertex(p.x, p.y, tc, [0, 0, 1], wrapUv(uv, p.x, p.y, 0, 0, 0)));
  for (const [a, b, c] of tris) index.push(top[a]!, top[b]!, top[c]!);
  // the inner face: the wrap turns in over a band (it runs outward on the surface as it runs inward on the board),
  // then the middle, under the endpaper
  const band = Math.max(0.05, uv.wrap - uv.edge);
  const inner = (i: number) => {
    const { p, n } = ring[i]!;
    const q = flat[i]!;
    return { p, n, q, r: new Vector2(q.x - n.x * band, q.y - n.y * band) };
  };
  const outerRing: number[] = [];
  const innerRing: number[] = [];
  flat.forEach((_, i) => {
    const { p, n, q, r } = inner(i);
    const spine = n.x < 0;
    outerRing.push(
      vertex(q.x, q.y, 0, [0, 0, -1], spine ? wrapUv(uv, 0, q.y, 0, 0, 0) : wrapUv(uv, p.x, p.y, n.x, n.y, uv.edge)),
    );
    innerRing.push(
      vertex(r.x, r.y, 0, [0, 0, -1], spine ? wrapUv(uv, 0, r.y, 0, 0, 0) : wrapUv(uv, p.x, p.y, n.x, n.y, uv.wrap)),
    );
  });
  for (let i = 0; i < flat.length; i++) {
    const j = (i + 1) % flat.length;
    index.push(outerRing[i]!, innerRing[i]!, outerRing[j]!, outerRing[j]!, innerRing[i]!, innerRing[j]!);
  }
  const middle = ShapeUtils.triangulateShape(
    flat.map((_, i) => inner(i).r),
    [],
  );
  for (const [a, b, c] of middle) index.push(innerRing[a]!, innerRing[c]!, innerRing[b]!);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  return g;
}
