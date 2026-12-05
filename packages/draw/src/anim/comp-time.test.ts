// A composition's time in its parent (add-draw-motion task 2.6, spec « Composition : le temps »): by the
// milliseconds from the start of its span, looping or once; its range bar's notches, end, cut and skipped frames.
import { describe, expect, it } from 'vitest';
import { comp, rect } from '../levels/test-support.js';
import { blank } from '../test-support.js';
import type { CompLayer, DrawDocument } from '../types.js';
import { compCoverage, compFrameAt } from './comp-time.js';
import { animated, ids } from './test-support.js';

/** The project with the composition on top. */
const holding = (doc: DrawDocument, c: CompLayer): DrawDocument => ({ ...doc, layers: [...doc.layers, c] });
const shown = (doc: DrawDocument, c: CompLayer) => ids(doc).map((_, i) => compFrameAt(doc, c, i));

describe('compFrameAt and compCoverage', () => {
  it('a shorter loop: 4 frames of 100 ms over 12 play three times, two notches', () => {
    const d = animated(12);
    const c = comp(d, [rect(d)], 4);
    const doc = holding(d, c);
    expect(shown(doc, c)).toEqual([0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3]);
    expect(compCoverage(doc, c)).toEqual({ restarts: [4, 8], end: null, cut: false, skipped: 0 });
  });

  it('once: its 4 frames, then its last one held until the 12th', () => {
    const d = animated(12);
    const c = comp(d, [rect(d)], 4, 'once');
    const doc = holding(d, c);
    expect(shown(doc, c)).toEqual([0, 1, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3]);
    expect(compCoverage(doc, c)).toEqual({ restarts: [], end: 4, cut: false, skipped: 0 });
  });

  it('starts with its span; before it, its first frame (not shown anyway)', () => {
    const d = animated(8);
    const f = ids(d);
    const c = { ...comp(d, [rect(d)], 3), span: { from: f[2], to: f[7] } };
    const doc = holding(d, c);
    expect(shown(doc, c)).toEqual([0, 0, 0, 1, 2, 0, 1, 2]);
    expect(compCoverage(doc, c)).toEqual({ restarts: [5], end: null, cut: false, skipped: 0 });
  });

  it('by the time: faster than its parent, frames are skipped; longer than its place, it is cut', () => {
    const d = animated(4);
    const fast = comp(d, [rect(d)], 4, 'loop', 50); // 200 ms
    expect(shown(holding(d, fast), fast)).toEqual([0, 2, 0, 2]);
    expect(compCoverage(holding(d, fast), fast)).toEqual({ restarts: [2], end: null, cut: false, skipped: 2 });
    const long = comp(d, [rect(d)], 6, 'once'); // 600 ms in 400
    expect(compCoverage(holding(d, long), long)).toEqual({ restarts: [], end: null, cut: true, skipped: 2 });
    const slow = comp(d, [rect(d)], 2, 'loop', 250);
    const timed = {
      ...d,
      timeline: { frames: d.timeline!.frames.map((fr, i) => ({ ...fr, ms: [100, 300, 50, 50][i] })) },
    };
    expect(shown(holding(timed, slow), slow)).toEqual([0, 0, 1, 1]); // starts at 0, 100, 400, 450 ms
  });

  it('in a still level: its first frame; an empty span shows nothing', () => {
    const d = blank();
    const c = comp(d, [rect(d)], 5);
    expect(compFrameAt(holding(d, c), c, 3)).toBe(0);
    expect(compFrameAt(holding(d, c), c, null)).toBe(0);
    expect(compCoverage(holding(d, c), c)).toEqual({ restarts: [], end: null, cut: false, skipped: 4 });
    const a = animated(3);
    const gone = { ...comp(a, [rect(a)], 2), span: { empty: true as const } };
    expect(compCoverage(holding(a, gone), gone)).toEqual({ restarts: [], end: null, cut: false, skipped: 1 });
  });
});
