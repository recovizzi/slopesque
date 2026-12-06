// Copying and pasting layers (spec draw-app « Calques : copier et coller »): the copy event writes the marker of the
// copy (and nothing else), a paste holding it pastes copies — on top, chosen, visible on the scope, one step —, a paste
// without it is not the layers'; from a composition to the project; a refusal shows its notice.
import { describe, expect, test } from 'vitest';
import { spanIndices } from '@slopesque/draw';
import { animatedDoc } from '../test/anim';
import { storeOf, withRects } from '../test/docs';
import { composed, smallRects } from '../test/levels';
import { levelDoc, rootDoc } from '../store/levels';
import { copyEvent, holdsCopy, keepCopy, LAYERS_TYPE, pasteCopied } from './clipboard';

/** A clipboard as a `copy` or `paste` event gives it: what was set, read back. */
function clipboard(seed: Record<string, string> = {}) {
  const data = new Map(Object.entries(seed));
  return {
    setData: (type: string, value: string) => void data.set(type, value),
    getData: (type: string) => data.get(type) ?? '',
    types: () => [...data.keys()],
  };
}

const copyWith = (c: ReturnType<typeof clipboard>) => {
  let prevented = false;
  const e = { clipboardData: c, preventDefault: () => void (prevented = true) };
  return { e, prevented: () => prevented };
};

describe('copy', () => {
  test('the chosen layers: the marker of the copy, nothing else; nothing chosen: not ours', () => {
    const store = storeOf(withRects(2));
    const c = clipboard();
    const none = copyWith(c);
    expect(copyEvent(store, none.e)).toBe(false);
    expect(none.prevented()).toBe(false);
    store.getState().select([levelDoc(store.getState()).layers[0].id]);
    const one = copyWith(c);
    expect(copyEvent(store, one.e)).toBe(true);
    expect(one.prevented()).toBe(true);
    expect(c.types()).toEqual([LAYERS_TYPE]);
    expect(c.getData(LAYERS_TYPE)).toBe(store.getState().copied?.token);
    expect(holdsCopy(store, c)).toBe(true);
    expect(holdsCopy(store, clipboard({ [LAYERS_TYPE]: 'another' }))).toBe(false); // an older copy, another editor
    expect(holdsCopy(store, clipboard())).toBe(false); // an image copied elsewhere since
  });
});

describe('paste', () => {
  test('copies on top, at the same place, chosen; one step', () => {
    const store = storeOf(withRects(2));
    const [a] = levelDoc(store.getState()).layers;
    keepCopy(store, [a.id]);
    expect(pasteCopied(store)).toBe(true);
    const layers = levelDoc(store.getState()).layers;
    expect(layers).toHaveLength(3);
    expect(layers[2]).toMatchObject({ name: a.name, t: a.t });
    expect(store.getState().selection).toEqual([layers[2].id]);
    store.getState().undo();
    expect(levelDoc(store.getState()).layers).toHaveLength(2);
  });

  test('visible on the scope: the strip’s selection', () => {
    const doc = withRects(1);
    const store = storeOf({ ...animatedDoc(6), layers: [...animatedDoc(6).layers, doc.layers[0]] });
    const s = store.getState();
    const f = levelDoc(s).timeline!.frames;
    keepCopy(store, [doc.layers[0].id]);
    s.set({ frame: f[3].id, frameKeys: { a: f[3].id, b: f[5].id } });
    pasteCopied(store);
    const view = levelDoc(store.getState());
    expect(spanIndices(view, view.layers.at(-1)!)).toEqual({ from: 3, to: 5 });
  });

  test('from a composition to the project', () => {
    const base = smallRects(2);
    const { doc, id } = composed(base, [], [base.layers[0].id]);
    const store = storeOf(doc);
    store.getState().enterLevel([id]);
    const inner = levelDoc(store.getState()).layers[0];
    keepCopy(store, [inner.id]);
    store.getState().leaveLevel();
    expect(pasteCopied(store)).toBe(true);
    const top = rootDoc(store.getState()).layers.at(-1)!;
    expect(top).toMatchObject({ kind: 'shape', name: inner.name, t: inner.t });
    expect(top.id).not.toBe(inner.id);
  });

  test('past the layers’ limit: refused, its notice; without a copy: nothing', () => {
    const store = storeOf(withRects(10));
    expect(pasteCopied(store)).toBe(false);
    keepCopy(store, [levelDoc(store.getState()).layers[0].id]);
    expect(pasteCopied(store)).toBe(false);
    expect(store.getState().notice).toMatchObject({ refusal: { kind: 'layers' }, adding: 'shape' });
  });
});
