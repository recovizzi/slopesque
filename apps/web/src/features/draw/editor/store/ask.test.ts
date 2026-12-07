// A window waiting for an answer: opened in the store, closed by its answer, which the promise gives back.
import { describe, expect, test } from 'vitest';
import { askEditor } from './ask';
import { storeOf, blank } from '../test/docs';

describe('askEditor', () => {
  test('the window is open until the answer, which resolves the wait', async () => {
    const store = storeOf(blank());
    const asked = askEditor<boolean>(store, answer => ({
      kind: 'bake',
      title: 'Figer',
      text: '',
      figures: '3 images',
      confirm: 'Figer',
      answer,
    }));
    const open = store.getState().ask;
    expect(open).toMatchObject({ kind: 'bake', figures: '3 images' });
    if (open?.kind !== 'bake') throw new Error('not a bake');
    open.answer(true);
    expect(store.getState().ask).toBeNull();
    await expect(asked).resolves.toBe(true);
  });
});
