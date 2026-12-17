import { describe, expect, it } from 'vitest';
import {
  constrainTarget,
  curlFrame,
  curlParams,
  curlVertex,
  landingRadius,
  minCurlRadius,
  progressOf,
  type CurlParams,
} from './curl.js';
import { dist, v2, type Vec2 } from '../math.js';

const W = 21.6;
const H = 21.6;
const base = (G: Vec2, T: Vec2, side: 1 | -1 = 1, lift = 0.18, settling = false) =>
  curlParams({
    G,
    T,
    W,
    H,
    radiusRatio: 0.12,
    liftRatio: lift,
    landing: 0.1,
    minRadius: minCurlRadius(W, H, [48, 12]),
    settling,
    side,
  });

/** The grid of the sheet (48 × 12 segments), curled. */
function grid(c: CurlParams, nx = 48, ny = 12) {
  const f = curlFrame(c);
  return Array.from({ length: ny + 1 }, (_, j) =>
    Array.from({ length: nx + 1 }, (_, i) => curlVertex((i / nx) * W, (j / ny) * H, f)),
  );
}
const length = (pts: { x: number; y: number; z: number }[]) =>
  pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i]!.x, p.y - pts[i]!.y, p.z - pts[i]!.z), 0);

const GRABS = [v2(W, H * 0.85), v2(W, H / 2), v2(W, H * 0.1), v2(W * 0.7, H), v2(W * 0.9, 0), v2(W * 0.5, H * 0.5)];
const POINTERS = [
  v2(W * 0.8, H * 0.6),
  v2(W * 0.4, H * 0.5),
  v2(0, H * 0.55),
  v2(-W * 0.6, H * 0.4),
  v2(-W * 1.5, H * 2),
  v2(W * 3, -H),
  v2(-W * 4, -H * 3),
  v2(W * 0.2, H * 1.8),
];

describe('the curl', () => {
  it('never moves the binding column, for any grab and any pointer', () => {
    for (const G of GRABS)
      for (const T of POINTERS)
        for (const row of grid(base(G, T))) {
          const p = row[0]!;
          expect(Math.hypot(p.x, p.z)).toBeLessThan(1e-9);
        }
  });

  it('never stretches the sheet: every line of the grid keeps its length within 1 %', () => {
    for (const G of GRABS)
      for (const T of POINTERS) {
        const g = grid(base(G, T));
        for (const row of g) expect(Math.abs(length(row) / W - 1)).toBeLessThan(0.01);
        for (let i = 0; i <= 48; i++) expect(Math.abs(length(g.map(r => r[i]!)) / H - 1)).toBeLessThan(0.01);
      }
  });

  it('keeps the pointer within the two discs of the binding', () => {
    for (const G of GRABS)
      for (const T of POINTERS) {
        const c = constrainTarget(G, T, H, minCurlRadius(W, H, [48, 12]));
        expect(dist(c, v2(0, H))).toBeLessThanOrEqual(dist(G, v2(0, H)) + 1e-6);
        expect(dist(c, v2(0, 0))).toBeLessThanOrEqual(dist(G, v2(0, 0)) + 1e-6);
      }
    expect(constrainTarget(v2(W, H / 2), v2(W / 2, H / 2), H)).toEqual(v2(W / 2, H / 2));
  });

  it('lands the grabbed point under the pointer, lifted by 2R (no arch)', () => {
    const G = v2(W, H * 0.7);
    const c = base(G, v2(W * 0.1, H * 0.62), 1, 0, true);
    const f = curlFrame(c);
    const g = curlVertex(G.x, G.y, f);
    expect(Math.hypot(g.x - c.T.x, g.y - c.T.y)).toBeLessThan(1e-9);
    expect(g.z).toBeCloseTo(2 * f.R, 9);
    expect(f.R).toBeGreaterThan(0);
  });

  it('folds along a diagonal from the top corner, straight from the middle, the other diagonal from the bottom', () => {
    // each pulled to the left, to the middle of the book
    const fold = (G: Vec2) => curlFrame(base(G, v2(0, H / 2)));
    const top = fold(v2(W, H * 0.95));
    const middle = fold(v2(W, H / 2));
    const bottom = fold(v2(W, H * 0.05));
    expect(Math.abs(middle.ny)).toBeLessThan(1e-9);
    expect(top.ny).toBeGreaterThan(0.3);
    expect(bottom.ny).toBeLessThan(-0.3);
    for (const f of [top, middle, bottom]) expect(f.nx).toBeGreaterThan(0.5);
  });

  it('starts without a jump: a pointer on the grab point leaves the sheet flat, the edge rises as it moves', () => {
    const G = v2(W, H / 2);
    for (const row of grid(base(G, G))) for (const p of row) expect(Math.abs(p.z)).toBeLessThan(1e-12);
    const top = (d: number) =>
      Math.max(
        ...grid(base(G, v2(W - d, H / 2)))
          .flat()
          .map(p => p.z),
      );
    expect(top(1e-5)).toBeLessThan(0.005);
    expect(top(1e-3)).toBeLessThan(0.03);
    expect(top(1e-3)).toBeLessThan(top(0.1));
  });

  it('never folds tighter than its radius near the grab point: the edge rolls on the whole cylinder', () => {
    const minR = minCurlRadius(W, H, [48, 12]);
    for (const G of [v2(W, H / 2), v2(W, H * 0.9), v2(W, H * 0.1)])
      for (const d of [0.01, 0.1, 0.5, 2, 5]) {
        const f = curlFrame(base(G, v2(G.x - d, G.y)));
        expect(f.R).toBeCloseTo(0.12 * W, 9);
        expect(f.R).toBeGreaterThan(minR);
      }
  });

  it('follows the pointer without a teleport: a small step of the pointer moves the sheet a little', () => {
    // straight, or slanting as the hand lets it (no slant at first: `heldTarget`)
    const G = v2(W, H * 0.6);
    for (const slant of [0, 1, -1]) {
      let before = grid(base(G, G)).flat();
      for (let k = 1; k <= 400; k++) {
        const t = k * 0.05;
        const now = grid(base(G, v2(G.x - t, G.y + slant * t * Math.min(1, t / (0.25 * W))))).flat();
        const moved = Math.max(
          ...now.map((p, i) => Math.hypot(p.x - before[i]!.x, p.y - before[i]!.y, p.z - before[i]!.z)),
        );
        // 0.5 mm of pointer: no point of the sheet moves 5 mm (the rising edge, the far corner on its lever)
        expect(moved).toBeLessThan(0.5);
        before = now;
      }
    }
  });

  it('lies flat, mirrored, on the left at the end of a turn', () => {
    const G = v2(W, H * 0.6);
    const c = base(G, v2(-W, H * 0.6), 1, 0.18, true);
    expect(c.p).toBe(1);
    for (const row of grid(c))
      for (const p of row) {
        expect(p.x).toBeLessThanOrEqual(1e-9);
        expect(Math.abs(p.z)).toBeLessThan(1e-9);
      }
  });

  it('turns back by symmetry: the mirrored frame gives the mirrored sheet', () => {
    for (const G of GRABS.slice(0, 3))
      for (const T of POINTERS.slice(0, 4)) {
        const right = grid(base(G, T, 1)).flat();
        const left = grid(base(G, T, -1)).flat();
        right.forEach((p, i) => {
          const q = left[i]!;
          expect(q.x).toBeCloseTo(-p.x, 9);
          expect(q.y).toBeCloseTo(p.y, 9);
          expect(q.z).toBeCloseTo(p.z, 9);
        });
      }
  });

  it('measures the progress from the grab to its mirror', () => {
    expect(progressOf(v2(W, 5), v2(W, 5))).toBe(0);
    expect(progressOf(v2(W, 5), v2(0, 5))).toBe(0.5);
    expect(progressOf(v2(W, 5), v2(-W, 5))).toBe(1);
    expect(progressOf(v2(W, 5), v2(-3 * W, 5))).toBe(1);
  });

  it('rises in an arch at the middle of the turn, and keeps unit normals', () => {
    const c = base(v2(W, H / 2), v2(0.001, H / 2));
    const f = curlFrame(c);
    expect(f.beta).toBeCloseTo(Math.asin(0.18), 3);
    for (const p of grid(c).flat()) expect(Math.hypot(p.nx, p.ny, p.nz)).toBeCloseTo(1, 9);
  });

  it('flattens into its landing smoothly: full before its last part, none at the end, no step in between', () => {
    expect(landingRadius(2, 0.4, 0.5)).toBe(2);
    expect(landingRadius(2, 1, 0.5)).toBe(0);
    expect(landingRadius(2, 0.75, 0.5)).toBeCloseTo(1, 9);
    expect(landingRadius(2, 0.5, 0)).toBe(2);
    const slope = (p: number) => (landingRadius(2, p + 1e-4, 0.5) - landingRadius(2, p, 0.5)) / 1e-4;
    expect(Math.abs(slope(0.5))).toBeLessThan(0.01);
    expect(Math.abs(slope(1 - 1e-4))).toBeLessThan(0.01);
  });

  it('while it flattens, the part laid over never sinks under the page it lands on (the arch kept within the fold)', () => {
    const G = v2(W, H / 2);
    for (let x = W; x >= -W; x -= W / 40) {
      const c = curlParams({
        ...{ G, T: v2(x, H / 2), W, H, radiusRatio: 0.12, liftRatio: 0.18 },
        landing: 0.5,
        minRadius: 0.5,
        settling: true,
        side: 1,
      });
      for (const p of grid(c).flat()) expect(p.z).toBeGreaterThan(-1e-9);
    }
  });
});
