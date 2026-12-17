// Where the leaves lie: an open book's top pages meeting at the binding, the higher one dipping into the gutter; a
// closed book's on their blocks; a turning leaf held at the binding over the pages it leaves and reaches.
import { describe, expect, it } from 'vitest';
import { bindingZ, restZ, sheetsBySide, type BookDims } from '../book/layout.js';
import { DEFAULT_PRESET } from '../preset.js';
import { dims, restPose, settings } from '../test-support.js';
import { newFlipper, requestTurn, stepFlipper, type Flipper } from './flipper.js';
import { diveAt, leafPoint, leafPoses, type LeavesState } from './leaf-pose.js';

const state = (d: BookDims, f: Flipper): LeavesState => restPose(d, f);
const pose = (d: BookDims, f: Flipper, leaf: number) => {
  const l = leafPoses(d, state(d, f)).find(p => p.leaf === leaf);
  if (!l) throw new Error(`no leaf ${leaf}`);
  return l;
};

describe('the leaves’ pose', () => {
  it('reaches a side’s height smoothly: from the binding’s at 0 to the side’s from `reach` on, flat there', () => {
    expect(diveAt(0, 1.5)).toBe(0);
    expect(diveAt(1.5, 1.5)).toBe(1);
    expect(diveAt(-4, 1.5)).toBe(1);
    expect(diveAt(0.75, 1.5)).toBeCloseTo(0.75);
    // no step in slope where it joins the side
    expect((diveAt(1.5, 1.5) - diveAt(1.49, 1.5)) / 0.01).toBeLessThan(0.02);
  });

  it('open on an uneven spread: the top pages meet at the binding, each at its block’s height a gutter away', () => {
    const d = dims(6);
    const f = newFlipper(2);
    const side = sheetsBySide(d, 2);
    const [left, right] = [pose(d, f, 1), pose(d, f, 2)];
    expect([left.visible, right.visible]).toEqual([true, true]);
    const bind = bindingZ(d, side);
    for (const l of [left, right]) expect(leafPoint(d, l, 0, 0).z).toBeCloseTo(bind, 9);
    const g = DEFAULT_PRESET.book.gutterCm;
    expect(leafPoint(d, left, g, 0).z).toBeCloseTo(restZ(d, side.left), 9);
    expect(leafPoint(d, right, g, 0).z).toBeCloseTo(restZ(d, side.right), 9);
    expect(leafPoint(d, right, d.W, 0)).toMatchObject({ x: d.W, z: restZ(d, side.right) });
    expect(leafPoint(d, left, d.W, 0).x).toBe(-d.W);
    // the sheets under the top ones not drawn
    expect(pose(d, f, 3).visible).toBe(false);
  });

  it('closed: its pages on their block, no dip', () => {
    const d = dims(6);
    const f = newFlipper(0);
    const top = pose(d, f, 1);
    expect(top.dive).toEqual([0, 0]);
    expect(top.z).toBeCloseTo(restZ(d, d.sheets), 9);
  });

  it('a turning leaf: held at the binding, over the top pages, from its start to its end', () => {
    const d = dims(6);
    let f = requestTurn(newFlipper(3), settings(d), 1);
    const side = sheetsBySide(d, 3);
    for (let ms = 0; ms < 1000; ms += 50) {
      const l = leafPoses(d, state(d, f)).find(p => p.curl);
      if (!l) break;
      expect(l.leaf).toBe(3);
      expect(leafPoint(d, l, 0, 0).z).toBeGreaterThan(bindingZ(d, side));
      expect(leafPoint(d, l, 0, 0).z).toBeLessThan(bindingZ(d, side) + 0.01);
      f = stepFlipper(f, settings(d), 50).flipper;
    }
    expect(f.turns).toHaveLength(0);
  });

  it('a glued block’s pages rise near the gutter, a turning leaf with them', () => {
    const d = dims(6);
    const rise = DEFAULT_PRESET.perfectBound;
    const f = stepFlipper(requestTurn(newFlipper(3), settings(d), 1), settings(d), 200).flipper;
    const poses = leafPoses(d, { ...restPose(d, f), rise });
    for (const l of poses.filter(p => p.visible)) expect(l.rise).toBe(rise.riseCm);
    const top = poses.find(p => p.leaf === 2)!;
    expect(leafPoint(d, top, rise.reachCm, 0).z - leafPoint(d, { ...top, rise: 0 }, rise.reachCm, 0).z).toBeCloseTo(
      rise.riseCm,
      9,
    );
  });
});
