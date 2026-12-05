// The delta between two JSON trees, by reference (delta.ts): nothing for what is shared, objects by key, lists of
// objects with ids by id, the rest whole; applied, it gives the tree back with the untouched parts shared; a delta
// that doesn't fit gives BAD, never throws.
import { describe, expect, it } from 'vitest';
import { applyDelta, BAD, delta } from './delta.js';

const a = { id: 'a', n: 1 };
const b = { id: 'b', n: 2 };
const c = { id: 'c', n: 3 };

describe('delta', () => {
  it('nothing between the same trees; a primitive or an array without ids whole', () => {
    const t = { x: [a, b], y: 1 };
    expect(delta(t, t)).toBeNull();
    expect(delta(1, 2)).toEqual({ k: 'v', v: 2 });
    expect(delta([1, 2], [1, 3])).toEqual({ k: 'v', v: [1, 3] });
    expect(delta({ p: 1 }, [1])).toEqual({ k: 'v', v: [1] });
    expect(delta({ p: 1, q: 's' }, { p: 1, q: 's' })).toBeNull(); // equal primitives, other objects
  });

  it('an object by key: what changed, what is new, what is gone; the shared parts never written', () => {
    const big = { pts: [1, 2, 3] };
    const from = { big, x: 1, gone: true };
    const to = { big, x: 2, fresh: 'y' };
    const d = delta(from, to);
    expect(d).toEqual({ k: 'o', set: { x: { k: 'v', v: 2 }, fresh: { k: 'v', v: 'y' } }, drop: ['gone'] });
    const back = applyDelta(from, d) as typeof to;
    expect(back).toEqual(to);
    expect(back.big).toBe(big);
  });

  it('a list of objects with ids by id: reordered, added, removed, one changed; the others shared', () => {
    const b2 = { ...b, n: 20 };
    const d = delta([a, b, c], [c, b2, { id: 'd', n: 4 }]);
    expect(d).toEqual({
      k: 'l',
      order: ['c', 'b', 'd'],
      set: { b: { k: 'o', set: { n: { k: 'v', v: 20 } }, drop: [] }, d: { k: 'v', v: { id: 'd', n: 4 } } },
    });
    const back = applyDelta([a, b, c], structuredClone(d)) as unknown[];
    expect(back).toEqual([c, b2, { id: 'd', n: 4 }]);
    expect(back[0]).toBe(c);
    expect(delta([a, b], [a, b].slice())).toBeNull();
    expect(delta([a, a], [a])).toEqual({ k: 'v', v: [a] }); // ids not distinct: whole
  });

  it('x,y pairs all moved: the move and the values the rounding puts apart, exactly', () => {
    const from = [0.1, 0.2, 10.3, 20.7, 1e-17, 3];
    const to = from.map((v, i) => v + (i % 2 ? -0.7 : 0.30000000000000004));
    const d = delta(from, to);
    expect(d?.k).toBe('s');
    expect(applyDelta(from, structuredClone(d))).toEqual(to);
    expect(delta([1, 2, 3, 4], [9, 8, 7, 6])).toEqual({ k: 'v', v: [9, 8, 7, 6] }); // not a move
    expect(delta([1, 2], [2, 3])).toEqual({ k: 'v', v: [2, 3] }); // too short to be worth it
    expect(applyDelta([1, 2, 3, 4], { k: 's', d: [1, 1], fix: [9, 0] })).toBe(BAD);
    expect(applyDelta([1, 'a'], { k: 's', d: [1, 1], fix: [] })).toBe(BAD);
  });

  it('a delta that does not fit gives BAD', () => {
    expect(applyDelta({ x: 1 }, null)).toEqual({ x: 1 });
    for (const d of [7, { k: 'z', set: {} }, { k: 'v' }, { k: 'o', set: 1, drop: [] }, { k: 'o', set: {}, drop: 1 }])
      expect(applyDelta({ x: 1 }, d)).toBe(BAD);
    expect(applyDelta([1], { k: 'l', order: [], set: {} })).toBe(BAD); // not a list with ids
    expect(applyDelta([a], { k: 'l', order: ['b'], set: {} })).toBe(BAD); // an id it lacks
    expect(applyDelta({ x: 1 }, { k: 'o', set: { y: { k: 'o', set: {}, drop: [] } }, drop: [] })).toBe(BAD);
    expect(applyDelta([a], { k: 'o', set: {}, drop: [] })).toBe(BAD);
  });
});
