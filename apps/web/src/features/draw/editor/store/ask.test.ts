// A window waiting for an answer: opened in the store, closed by its answer, which the promise gives back; one at a
// time, never replaced: a second wait opens its window once the first is answered, a window without a wait does not
// open over another.
import { describe, expect, test } from 'vitest';
import { askEditor, showAsk } from './ask';
import type { EditorAsk, EditorStore } from './state';
import { storeOf, blank } from '../test/docs';

const confirm = (store: EditorStore, figures: string) =>
  askEditor<boolean>(store, answer => ({
    kind: 'bake',
    title: 'Figer',
    text: '',
    figures,
    confirm: 'Figer',
    answer,
  }));

/** The bake confirmation open now. */
function openBake(store: EditorStore): Extract<EditorAsk, { kind: 'bake' }> {
  const open = store.getState().ask;
  if (open?.kind !== 'bake') throw new Error('not a bake');
  return open;
}

describe('askEditor', () => {
  test('the window is open until the answer, which resolves the wait', async () => {
    const store = storeOf(blank());
    const asked = confirm(store, '3 images');
    expect(store.getState().ask).toMatchObject({ kind: 'bake', figures: '3 images' });
    openBake(store).answer(true);
    expect(store.getState().ask).toBeNull();
    await expect(asked).resolves.toBe(true);
  });

  test('a second wait does not replace the open window: it opens once the first is answered, both resolve', async () => {
    const store = storeOf(blank());
    const first = confirm(store, '3 images');
    const second = confirm(store, '5 images');
    const third = confirm(store, '7 images');
    expect(openBake(store).figures).toBe('3 images');
    openBake(store).answer(false);
    await expect(first).resolves.toBe(false);
    expect(openBake(store).figures).toBe('5 images');
    openBake(store).answer(true);
    await expect(second).resolves.toBe(true);
    expect(openBake(store).figures).toBe('7 images');
    openBake(store).answer(true);
    await expect(third).resolves.toBe(true);
    expect(store.getState().ask).toBeNull();
  });

  test('a wait opens after a window without one (« Enchaîner ») is closed', async () => {
    const store = storeOf(blank());
    expect(showAsk(store, { kind: 'chain', layer: 'a' })).toBe(true);
    const asked = confirm(store, '3 images');
    expect(store.getState().ask).toMatchObject({ kind: 'chain' });
    store.getState().set({ ask: null });
    openBake(store).answer(true);
    await expect(asked).resolves.toBe(true);
  });
});

describe('showAsk', () => {
  test('does not open over a window waiting for its answer', async () => {
    const store = storeOf(blank());
    const asked = confirm(store, '3 images');
    expect(showAsk(store, { kind: 'chain', layer: 'a' })).toBe(false);
    openBake(store).answer(false);
    await expect(asked).resolves.toBe(false);
    expect(showAsk(store, { kind: 'chain', layer: 'a' })).toBe(true);
  });
});
