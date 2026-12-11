// Pasting an evolving layer on a frame between its steps, with the scope « Image » (decision 27: an evolution makes the
// layer visible over its duration; the span covers the steps): the pasted layer's evolution must stay visible.
import { describe, expect, test } from 'vitest';
import { spanIndices } from '@slopesque/draw';
import { levelDoc } from '../store/levels';
import { storeOf } from '../test/docs';
import { evolving } from '../test/levels';
import { keepCopy, pasteCopied } from './clipboard';

describe('paste of an evolving layer', () => {
  test('scope Image on frame 5: its span still covers its steps (frames 1 → 10)', () => {
    const e = evolving(10);
    const store = storeOf(e.doc);
    store.getState().set({ frame: e.frames[4], frameKeys: { a: e.frames[4], b: e.frames[4] }, scope: 'frame' });
    store.getState().select([e.id]);
    keepCopy(store);
    expect(pasteCopied(store)).toBe(true);
    const view = levelDoc(store.getState());
    const pasted = view.layers.filter(l => l.motion).at(-1)!;
    expect(pasted.id).not.toBe(e.id);
    expect(spanIndices(view, pasted)).toEqual({ from: 0, to: 9 });
  });

  test('scope Toutes: no span', () => {
    const e = evolving(10);
    const store = storeOf(e.doc);
    store.getState().set({ frame: e.frames[4], frameKeys: { a: e.frames[4], b: e.frames[4] }, scope: 'all' });
    store.getState().select([e.id]);
    keepCopy(store);
    expect(pasteCopied(store)).toBe(true);
    const pasted = levelDoc(store.getState())
      .layers.filter(l => l.motion)
      .at(-1)!;
    expect(pasted.span).toBeNull();
  });
});
