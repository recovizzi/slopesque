// The store's errors (store.ts): an error of an action outside the chat becomes a Toast (fail), the chat's note stays
// apart; a Toast closed is dropped.
import { afterEach, expect, test } from 'vitest';
import { useStore } from './store';

afterEach(() => useStore.setState({ toasts: [], note: '' }));

test('fail: one danger Toast per error, in order, none for an empty one; the note untouched', () => {
  const { fail } = useStore.getState();
  fail("Seul l'hôte peut changer ce réglage.");
  fail('');
  fail('Nom déjà pris.');
  const { toasts, note } = useStore.getState();
  expect(toasts.map(t => [t.message, t.tone])).toEqual([
    ["Seul l'hôte peut changer ce réglage.", 'danger'],
    ['Nom déjà pris.', 'danger'],
  ]);
  expect(new Set(toasts.map(t => t.id)).size).toBe(2);
  expect(note).toBe('');
});

test('dropToast: only that one goes', () => {
  const { fail } = useStore.getState();
  fail('A');
  fail('B');
  const [a] = useStore.getState().toasts;
  useStore.getState().dropToast(a!.id);
  expect(useStore.getState().toasts.map(t => t.message)).toEqual(['B']);
});

test('fail: the same error again is one Toast, a new one (its time starts anew), last', () => {
  const { fail } = useStore.getState();
  fail("Ce n'est pas ton tour.");
  fail('Nom déjà pris.');
  const first = useStore.getState().toasts[0]!.id;
  fail("Ce n'est pas ton tour.");
  const { toasts } = useStore.getState();
  expect(toasts.map(t => t.message)).toEqual(['Nom déjà pris.', "Ce n'est pas ton tour."]);
  expect(toasts[1]!.id).not.toBe(first);
});
