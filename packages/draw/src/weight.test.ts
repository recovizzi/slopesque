// What a project weighs: its JSON and the blobs it references, one measure.
import { describe, expect, it } from 'vitest';
import { emptyDocument } from './document.js';
import { FULL_PROFILE } from './profile.js';
import { estimateWeight, projectBytes, weightSamples } from './weight.js';
import type { DrawDocument } from './types.js';

const doc = (): DrawDocument => ({
  ...emptyDocument({ format: 'square', background: null, animated: false }, FULL_PROFILE),
  assets: { a: { mime: 'image/webp', w: 1, h: 1, bytes: 100 }, b: { mime: 'image/webp', w: 1, h: 1, bytes: 7 } },
});
const json = (d: DrawDocument) => new TextEncoder().encode(JSON.stringify(d)).length;

describe('projectBytes', () => {
  it('is the JSON plus the referenced blobs, by their size, else the size the asset notes', () => {
    const d = doc();
    expect(projectBytes(d, new Map([['a', { size: 1000 }]]))).toBe(json(d) + 1000 + 7);
    expect(projectBytes(d)).toBe(json(d) + 107);
  });
  it('takes a blob from the first source that has it, and ignores blobs the document does not reference', () => {
    const d = doc();
    const bytes = projectBytes(
      d,
      new Map([['b', { size: 5 }]]),
      new Map([
        ['b', { size: 99 }],
        ['a', { size: 10 }],
        ['gone', { size: 1e9 }],
      ]),
    );
    expect(bytes).toBe(json(d) + 5 + 10);
  });
});

describe('the weight of a baked mix, estimated (add-draw-motion task 4.5)', () => {
  const job = (sizes: number[]) => ({ groups: sizes.map(n => ({ frames: Array<string>(n).fill('f') })) });

  it('renders the first, the middle and the last picture first', () => {
    expect(weightSamples(job([]))).toEqual([]);
    expect(weightSamples(job([1]))).toEqual([0]);
    expect(weightSamples(job([1, 1]))).toEqual([0, 1]);
    expect(weightSamples(job([1, 1, 1, 1, 1]))).toEqual([0, 2, 4]);
  });

  it('is the samples’ mean times the pictures, over the project’s weight; refused past 40 MB, before the rest', () => {
    const d = doc();
    const e = estimateWeight(d, job([3, 1, 2]), [100, 200, 300], FULL_PROFILE);
    expect(e).toEqual({ pictures: 3, frames: 6, bytes: 600, total: projectBytes(d) + 600, refusal: null });
    const big = estimateWeight(d, job(Array<number>(24).fill(1)), [2e6, 2e6], FULL_PROFILE);
    expect(big.bytes).toBe(48e6);
    expect(big.refusal).toEqual({ kind: 'bytes', limit: 40 * 1024 * 1024, count: big.total });
  });
});
