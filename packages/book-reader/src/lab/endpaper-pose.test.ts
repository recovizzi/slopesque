// The endpaper checked by the book's pose (`endpaperCover`), frame by frame, in every binding: nothing but a turning
// leaf drawn over an endpaper lying open, coming back to it or turning the last page away from it; and with the blocks
// posed by the defect's rule (`poseOldBlocks`), the check sees a block over it — the witness that it still sees the
// defect — where a block of one sheet is thick enough to be drawn (not the perfect bound sample's thin paper: it never
// showed).
import { describe, expect, it } from 'vitest';
import type { BookDims } from '../book/layout.js';
import type { Binding } from '@slopesque/book';
import { Reading } from '../engine/reading.js';
import { DEFAULT_PRESET } from '../preset.js';
import { buildBook } from '../scene/book-mesh.js';
import { poseBook } from '../scene/book-pose.js';
import { sharedUniforms } from '../scene/shaders.js';
import { dims, PERFECT, perfectDims, stapledDims } from '../test-support.js';
import { leavesOf } from '../turns/leaf-pose.js';
import { endpaperCover, poseOldBlocks, type EndpaperPose, type EndpaperSide } from './endpaper-pose.js';

const shared = sharedUniforms();
const SEGMENTS: [number, number] = [8, 2];
const BINDINGS: [string, BookDims, Binding][] = [
  ['hard cover', dims(6), { kind: 'hardcover' }],
  ['stapled', stapledDims(6), { kind: 'stapled', finish: 'print' }],
  ['perfect bound', perfectDims(24), PERFECT],
];

/** A turn `dir` from `from`, the endpaper `side` read by its pose at each frame (null frames left out). */
function read(d: BookDims, binding: Binding, from: number, dir: 1 | -1, side: EndpaperSide, old: boolean) {
  const b = buildBook(d, binding, shared, DEFAULT_PRESET, SEGMENTS);
  const r = new Reading(d, DEFAULT_PRESET, { start: from, reduced: false });
  r.goTo(from);
  r.turn(dir);
  const out: EndpaperPose[] = [];
  for (let i = 0, still = 0; i < 400 && still < 10; i++) {
    r.step(1000 / 60, 1.6);
    poseBook(b, shared, { ...leavesOf(r, SEGMENTS), dim: r.dim });
    if (old) poseOldBlocks(b, r.shown);
    const g = endpaperCover(b, r.flipper, side);
    if (g) out.push(g);
    if (!r.moving(1.6)) still++;
  }
  return out;
}

const covered = (f: EndpaperPose[]) => f.filter(g => g.block || g.resting.length).length;
/** A block of one sheet is drawn (`poseBook`): the defect could show. */
const thick = (d: BookDims) => d.ts - 0.01 > 0.005;

describe('an endpaper checked by its pose', () => {
  it('the hard cover and the stapled samples can show the defect, the perfect bound one cannot', () => {
    expect(BINDINGS.map(([, d]) => thick(d))).toEqual([true, true, false]);
  });

  for (const [name, d, binding] of BINDINGS) {
    it(`${name}: back to the front endpaper, nothing over it; the old blocks seen over it`, () => {
      const now = read(d, binding, 2, -1, 'front', false);
      expect(now.length).toBeGreaterThan(10);
      expect(covered(now)).toBe(0);
      expect(covered(read(d, binding, 2, -1, 'front', true)) > 0).toBe(thick(d));
    });

    it(`${name}: the last page turned away from the back endpaper, nothing over it; the old blocks seen over it`, () => {
      const last = d.leaves - 1;
      const now = read(d, binding, last - 1, 1, 'back', false);
      expect(now.length).toBeGreaterThan(10);
      expect(covered(now)).toBe(0);
      expect(covered(read(d, binding, last - 1, 1, 'back', true)) > 0).toBe(thick(d));
    });
  }

  it('an endpaper with a sheet resting on it is not read', () => {
    const [, d, binding] = BINDINGS[0]!;
    const b = buildBook(d, binding, shared, DEFAULT_PRESET, SEGMENTS);
    const r = new Reading(d, DEFAULT_PRESET, { start: 3, reduced: false });
    r.goTo(3);
    poseBook(b, shared, { ...leavesOf(r, SEGMENTS), dim: r.dim });
    expect(endpaperCover(b, r.flipper, 'front')).toBeNull();
  });
});
