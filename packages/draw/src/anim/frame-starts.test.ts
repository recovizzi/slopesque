// The frame start times, one computation for every reader (the timeline's, a composition's, an evolution's, an import's).
import { describe, expect, it } from 'vitest';
import { retime } from './import.js';
import { frameAtMs, frameStarts, startsOfDelays } from './timeline.js';
import { animated, ids } from './test-support.js';
import { setDelays } from './delays.js';
import { FULL_PROFILE } from '../profile.js';

describe('frameStarts and frameAtMs', () => {
  it('gives each frame its start, then the total, memoised by timeline', () => {
    const d = animated(3);
    const r = setDelays(d, [ids(d)[1]], 250, FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    const t = r.doc.timeline!;
    expect(frameStarts(t)).toEqual([0, 100, 350, 450]);
    expect(frameStarts(t)).toBe(frameStarts(t));
    expect(startsOfDelays([])).toEqual([0]);
  });

  it('finds the frame shown at a time: the last one that has started', () => {
    const starts = [0, 100, 350, 450];
    expect([0, 99, 100, 349, 350, 449].map(ms => frameAtMs(starts, 3, ms))).toEqual([0, 0, 1, 1, 2, 2]);
    expect(frameAtMs([0], 0, 10)).toBe(0);
  });
});

describe('retime', () => {
  it('takes zero and negative delays as zero, and loops the source', () => {
    const source = [{ ms: 0 }, { ms: 50 }, { ms: -20 }, { ms: 100 }];
    expect(retime(source, [{ ms: 10 }, { ms: 40 }, { ms: 60 }, { ms: 0 }, { ms: 200 }, { ms: 30 }])).toEqual([
      1, 1, 3, 3, 3, 1,
    ]);
  });

  it('shows the first frame of a source of no length, or no source', () => {
    expect(retime([{ ms: 0 }, { ms: -5 }], [{ ms: 10 }, { ms: 10 }])).toEqual([0, 0]);
    expect(retime([], [{ ms: 10 }])).toEqual([0]);
  });
});
