// The blocks under their top pages: at every quality level, binding, book thickness and spread, at rest and
// while a leaf turns, a block's top never rises over its top page as the page's grid draws it (straight between its
// columns) — the pale bands along the inner side of the pages in low and medium quality.
import { describe, expect, it } from 'vitest';
import { bindingZ, leafKind, type BookDims } from '../book/layout.js';
import { DEFAULT_PRESET } from '../preset.js';
import { QUALITY, segmentsFor, type Quality } from '../quality.js';
import { dims, perfectDims, restPose, settings, stapledDims } from '../test-support.js';
import { BLOCK_COLUMNS, blockColumnAt, blockDip, pageDip } from './block-top.js';
import { newFlipper, requestTurn, stepFlipper, type Flipper } from './flipper.js';
import { leafPoint, leafPoses, openness, type LeavesState } from './leaf-pose.js';

type Dip = (x: number, drop: number, reach: number, w: number, columns: number) => number;

/** Straight between the points of `nodes` (increasing), at `x`. */
function along(nodes: number[], value: (x: number) => number, x: number): number {
  const i = Math.max(0, Math.min(nodes.length - 2, nodes.findIndex(n => n > x) - 1));
  const [a, b] = [nodes[i]!, nodes[i + 1]!];
  const k = (x - a) / (b - a);
  return value(a) * (1 - k) + value(b) * k;
}

/** The least height of each top page over its block near the binding (cm; negative: the block shows through). */
function clearance(d: BookDims, s: LeavesState, dip: Dip): number {
  const columns = s.segments[0];
  const pageNodes = Array.from({ length: columns + 1 }, (_, k) => (k * d.W) / columns);
  const blockNodes = Array.from({ length: BLOCK_COLUMNS + 1 }, (_, i) => blockColumnAt(i) * d.W);
  const open = openness(d, s.flipper);
  const bind = bindingZ(d, s.shown);
  let least = Infinity;
  for (const l of leafPoses(d, s)) {
    if (!l.visible || l.curl || leafKind(d, l.leaf) !== 'sheet') continue;
    const count = l.side === -1 ? s.shown.left : s.shown.right;
    const h = count * d.ts - 0.01;
    if (h <= 0.005) continue;
    const drop = open * Math.min(0, bind - (d.tc + count * d.ts));
    const page = (px: number) => leafPoint(d, l, px, d.H / 2).z;
    const block = (x: number) => d.tc + h + dip(x, drop, s.gutterCm, d.W, columns);
    for (let i = 0; i <= 400; i++) {
      const x = (i / 400) * 2 * s.gutterCm;
      least = Math.min(least, along(pageNodes, page, x) - along(blockNodes, block, x));
    }
  }
  return least;
}

const LEVELS = Object.keys(QUALITY) as Quality[];
const BOOKS: [string, (n: number) => BookDims][] = [
  ['hardcover', n => dims(n)],
  ['stapled', n => stapledDims(n)],
  ['perfect bound', n => perfectDims(n)],
];

/** Every spread at rest, and a turn each way from it at a few moments. */
function* moments(d: BookDims): Generator<Flipper> {
  for (let p = 1; p < d.leaves; p++) {
    yield newFlipper(p);
    for (const dir of [1, -1] as const)
      for (const ms of [120, 300, 520]) {
        const f = requestTurn(newFlipper(p), settings(d), dir);
        if (f.turns.length) yield stepFlipper(f, settings(d), ms).flipper;
      }
  }
}

function leastOver(make: (n: number) => BookDims, q: Quality, dip: Dip): number {
  let least = Infinity;
  for (const n of [6, 12, 30, 60]) {
    const d = make(n);
    for (const f of moments(d)) {
      const s = restPose(d, f, { segments: segmentsFor(q, DEFAULT_PRESET.curl.segments) });
      least = Math.min(least, clearance(d, s, dip));
    }
  }
  return least;
}

// every pose of every frame of every binding: CPU-bound, a few seconds alone, more on a loaded machine
describe('the blocks under their top pages', { timeout: 30_000 }, () => {
  for (const [name, make] of BOOKS)
    it(`${name}: no block over its page at any level, spread or moment of a turn`, () => {
      for (const q of LEVELS) expect(leastOver(make, q, blockDip), q).toBeGreaterThanOrEqual(0);
    });

  it('a block following the smooth curve rose over the coarser grids’ pages (the bands)', () => {
    const smooth: Dip = (x, drop, reach) => pageDip(x, drop, reach);
    expect(leastOver(BOOKS[0]![1], 'low', smooth)).toBeLessThan(-0.005);
    expect(leastOver(BOOKS[0]![1], 'medium', smooth)).toBeLessThan(0);
  });

  it('the dip is the page’s on its columns, straight between them, nothing past its reach', () => {
    expect(blockDip(0, -1, 1.5, 20, 10)).toBeCloseTo(-1);
    expect(blockDip(2, -1, 1.5, 20, 10)).toBeCloseTo(pageDip(2, -1, 1.5));
    expect(blockDip(1, -1, 1.5, 20, 10)).toBeCloseTo(-0.5);
    expect(blockDip(5, -1, 1.5, 20, 10)).toBeCloseTo(0);
  });
});
