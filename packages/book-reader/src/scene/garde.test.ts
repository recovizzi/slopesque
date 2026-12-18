// A garde shown like a page: turning back to it (or turning its last page away), nothing but the turning leaf lies over
// it — the block of the sheets leaving it is no longer drawn, from the turn's first frame to the end of its settling —,
// while every other block is drawn as before: under a resting page, at its shown height. A reading stepped frame by
// frame, the book posed at each, every binding.
import { describe, expect, it } from 'vitest';
import type { BookDims } from '../book/layout.js';
import type { EngineBinding } from '../book/source.js';
import { Reading } from '../engine/reading.js';
import { DEFAULT_PRESET } from '../preset.js';
import { dims, PERFECT, perfectDims, stapledDims } from '../test-support.js';
import { leavesOf } from '../turns/leaf-pose.js';
import { buildBook, curledLeaves, type BookMeshes } from './book-mesh.js';
import { poseBook } from './book-pose.js';
import { sharedUniforms } from './shaders.js';

const shared = sharedUniforms();
const SEGMENTS: [number, number] = [8, 2];
const BINDINGS: [string, BookDims, EngineBinding][] = [
  ['hard cover', dims(6), { kind: 'hardcover' }],
  ['stapled', stapledDims(6), { kind: 'stapled', finish: 'print' }],
  ['perfect bound', perfectDims(24), PERFECT],
];

interface Frame {
  left: number;
  turning: number[];
  blocks: { left: boolean; right: boolean };
  heights: { left: number; right: number };
  shown: { left: number; right: number };
  /** The sheets drawn on each side that do not turn. */
  resting: { left: number[]; right: number[] };
}

/** A reading settled at `from`, a turn `dir`, each frame posed until all is still (and a few more). */
function frames(d: BookDims, binding: EngineBinding, from: number, dir: 1 | -1): Frame[] {
  const b: BookMeshes = buildBook(d, binding, shared, DEFAULT_PRESET, SEGMENTS);
  const r = new Reading(d, DEFAULT_PRESET, { start: from, reduced: false });
  r.goTo(from);
  r.turn(dir);
  const out: Frame[] = [];
  for (let i = 0, still = 0; i < 400 && still < 10; i++) {
    r.step(1000 / 60, 1.6);
    poseBook(b, shared, { ...leavesOf(r, SEGMENTS), dim: r.dim });
    const turning = r.flipper.turns.map(t => t.leaf);
    const drawn = curledLeaves(b).filter(([leaf, m]) => m.visible && leaf >= 1 && leaf <= d.sheets);
    const side = (onLeft: boolean) =>
      drawn.filter(([leaf]) => !turning.includes(leaf) && leaf < r.flipper.left === onLeft).map(([leaf]) => leaf);
    out.push({
      left: r.flipper.left,
      turning,
      blocks: { left: b.blocks.left.visible, right: b.blocks.right.visible },
      heights: { left: b.blocks.left.scale.z, right: b.blocks.right.scale.z },
      shown: { ...r.shown },
      resting: { left: side(true), right: side(false) },
    });
    if (!r.moving(1.6)) still++;
  }
  return out;
}

const blockHeight = (d: BookDims, count: number) => Math.max(0.001, count * d.ts - 0.01);

describe('a garde shown like a page', () => {
  for (const [name, d, binding] of BINDINGS) {
    it(`${name}: back to the front garde, no block over it at any frame`, () => {
      const f = frames(d, binding, 2, -1);
      expect(f.some(x => x.turning.length)).toBe(true);
      expect(f.at(-1)!.left).toBe(1);
      // the block of the sheet leaving was shown a sheet high until it settled: never drawn now
      expect(f.some(x => x.shown.left > 0.5)).toBe(true);
      for (const x of f) expect([x.blocks.left, x.resting.left]).toEqual([false, []]);
    });

    it(`${name}: the last page turned away from the back garde, no block over it at any frame`, () => {
      const last = d.leaves - 1;
      const f = frames(d, binding, last - 1, 1);
      expect(f.at(-1)!.left).toBe(last);
      expect(f.some(x => x.shown.right > 0.5)).toBe(true);
      for (const x of f) expect([x.blocks.right, x.resting.right]).toEqual([false, []]);
    });

    it(`${name}: a page turned over the garde: its block grows under it once it rests there, as before`, () => {
      const f = frames(d, binding, 1, 1);
      for (const x of f.filter(y => y.turning.length)) expect(x.blocks.left).toBe(false);
      const end = f.at(-1)!;
      expect(end.left).toBe(2);
      expect(end.heights.left).toBeCloseTo(blockHeight(d, 1), 9);
    });

    it(`${name}: back to an inner spread, the blocks drawn at their shown heights at every frame, as before`, () => {
      const f = frames(d, binding, 4, -1);
      for (const x of f) {
        expect(x.heights.left).toBeCloseTo(blockHeight(d, x.shown.left), 9);
        expect(x.heights.right).toBeCloseTo(blockHeight(d, x.shown.right), 9);
      }
      expect(f.some(x => x.turning.length && x.resting.left.length === 1)).toBe(true);
    });
  }
});
