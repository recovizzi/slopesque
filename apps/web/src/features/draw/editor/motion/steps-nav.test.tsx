// @vitest-environment happy-dom
// The banner's way through more than two steps (add-draw-motion decision 36; spec « Évolution : le bandeau et les
// étapes »): two buttons around the step's name — « ◆ Début » / « ‹ Précédent », « 2 » / « Étape 2/5 », « Suivant › » /
// « Fin ◆ » —; a click to the step before or after, held 2 s or Maj + Entrée to the end; between two steps no name,
// nothing pressed; compact, Précédent and Suivant by their chevron. The words: `stepNav`, pure.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { FULL_PROFILE } from '@slopesque/draw';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { EditorContext } from '../store/context';
import { frameIndexOf, levelDoc } from '../store/levels';
import type { EditorStore } from '../store/state';
import { storeOf } from '../test/docs';
import { evolving } from '../test/levels';
import { Banner } from './Banner';
import { stepNav } from './model';

/** The ballon with steps on frames `at` (of 10), chosen, the editor on frame `on`; the banner shown. */
function ballon(at: number[], on: number, compact = false) {
  const e = evolving(10);
  const store = storeOf(e.doc, FULL_PROFILE);
  const view = levelDoc(store.getState());
  const motion = view.layers.find(l => l.id === e.id)!.motion!;
  const keys = at.map(i => ({ ...motion.keys[0], frame: e.frames[i] }));
  store
    .getState()
    .apply(
      { ...view, layers: view.layers.map(l => (l.id === e.id ? { ...l, motion: { keys } } : l)) },
      { on: 'level' },
    );
  store.getState().select([e.id]);
  go(store, e.frames[on]);
  render(
    <EditorContext value={store}>
      <Banner compact={compact} />
    </EditorContext>,
  );
  return { ...e, store };
}
function go(store: EditorStore, frame: string) {
  store.getState().set({ frame, frameKeys: { a: frame, b: frame } });
}
const steps = () =>
  within(screen.getByRole('toolbar', { name: /^Évolution de / })).getByRole('group', { name: 'Étapes' });
const words = () => [...steps().children].map(c => c.textContent);
const button = (name: string) => within(steps()).getByRole('button', { name });

/** « Un appui de plus de 2 secondes ». */
const LONG_PRESS_MS = 2000;

afterEach(cleanup);

describe('the words, pure', () => {
  test('four steps: on the 2nd « ◆ Début | 2 | Suivant › », on the 3rd « ‹ Précédent | 3 | Fin ◆ »', () => {
    const second = stepNav(4, 1, 1);
    expect([second.before.word, second.name, second.after.word]).toEqual(['◆ Début', '2', 'Suivant ›']);
    expect([second.before.to, second.after.to, second.before.pressed]).toEqual([0, 2, false]);
    const third = stepNav(4, 2, 2);
    expect([third.before.word, third.name, third.after.word]).toEqual(['‹ Précédent', '3', 'Fin ◆']);
    expect(third.before.tip).toBe('Étape d’avant — appui long ou Maj : le Début');
    expect(third.after.end).toBe(true);
  });

  test('on an end: it pressed, no name; between two steps: those two, nothing pressed, no name', () => {
    const start = stepNav(4, 0, 0);
    expect([start.before.word, start.before.pressed, start.name, start.after.word]).toEqual([
      '◆ Début',
      true,
      null,
      'Suivant ›',
    ]);
    const between = stepNav(4, -1, 1);
    expect([between.before.word, between.before.to, between.name, between.after.to]).toEqual([
      '‹ Précédent',
      1,
      null,
      2,
    ]);
    expect(between.after.pressed || between.before.pressed).toBe(false);
  });

  test('beyond four steps: « Étape 2/5 », « Étapes 2–3/5 » between; compact: « ‹ », « › »', () => {
    expect(stepNav(5, 1, 1).name).toBe('Étape 2/5');
    expect(stepNav(5, 0, 0).name).toBe('Étape 1/5');
    expect(stepNav(5, -1, 1).name).toBe('Étapes 2–3/5');
    expect([stepNav(5, 2, 2).before.short, stepNav(5, 2, 2).after.short]).toEqual(['‹', '›']);
  });
});

describe('in the banner', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  test('« ◆ Début | 2 | Suivant › »; Suivant to the 3rd step: « ‹ Précédent | 3 | Fin ◆ »', () => {
    const { store } = ballon([0, 2, 5, 9], 2);
    expect(words()).toEqual(['◆ Début', '2', 'Suivant ›']);
    expect(button('◆ Début').getAttribute('aria-pressed')).toBe('false');
    expect(button('Suivant ›').hasAttribute('aria-pressed')).toBe(false);
    expect(button('Suivant ›').getAttribute('data-tip')).toBe('Étape d’après — appui long ou Maj : la Fin');
    fireEvent.click(button('Suivant ›'));
    expect(frameIndexOf(store.getState())).toBe(5);
    expect(words()).toEqual(['‹ Précédent', '3', 'Fin ◆']);
    fireEvent.click(button('‹ Précédent'));
    expect(frameIndexOf(store.getState())).toBe(2);
  });

  test('Suivant held 2 s goes to the Fin, its click swallowed; Maj + Entrée on Précédent to the Début', () => {
    const { store, frames } = ballon([0, 2, 5, 9], 2);
    const next = button('Suivant ›');
    fireEvent.pointerDown(next, { button: 0 });
    act(() => void vi.advanceTimersByTime(LONG_PRESS_MS));
    expect(frameIndexOf(store.getState())).toBe(9);
    fireEvent.pointerUp(next);
    fireEvent.click(next);
    expect(frameIndexOf(store.getState())).toBe(9);
    expect(words()).toEqual(['‹ Précédent', 'Fin ◆']);
    expect(button('Fin ◆').getAttribute('aria-pressed')).toBe('true');
    act(() => go(store, frames[5]));
    fireEvent.keyDown(button('‹ Précédent'), { key: 'Enter', shiftKey: true });
    expect(frameIndexOf(store.getState())).toBe(0);
    expect(button('◆ Début').getAttribute('aria-pressed')).toBe('true');
  });

  test('between two steps: those two, no name, nothing pressed', () => {
    const { store } = ballon([0, 2, 5, 9], 3);
    expect(words()).toEqual(['‹ Précédent', 'Suivant ›']);
    fireEvent.click(button('Suivant ›'));
    expect(frameIndexOf(store.getState())).toBe(5);
  });

  test('five steps: « Étape 2/5 »; compact, Précédent and Suivant by their chevron', () => {
    const { store } = ballon([0, 2, 4, 6, 9], 4, true);
    expect(words()).toEqual(['‹', 'Étape 3/5', '›']);
    fireEvent.click(button('Suivant ›'));
    expect(frameIndexOf(store.getState())).toBe(6);
  });
});
