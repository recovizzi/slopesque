// The frame start times, one computation for every reader (the timeline's, a composition's, an evolution's, an import's).
import { describe, expect, it } from 'vitest';
import { retime } from './import.js';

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
