// @vitest-environment happy-dom
// The banner's way through more than two steps (add-draw-motion decision 36; spec « Évolution : le bandeau et les
// étapes »): two buttons — « ◆ Début » / « ‹ Précédent », « Suivant › » / « Fin ◆ » — around the step's name (« 2 »,
// « Étape 2/5 »: in the full row, shown when it has room — oneRow.test.ts —; never compact; the group's description
// always); a click to the step before or after, held 2 s or Maj + Entrée to the end; between two steps nothing pressed;
// compact, Précédent and Suivant by their chevron. The words: `stepNav`, pure.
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

  test('on an end: it pressed; between two steps: those two, nothing pressed', () => {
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

  test('beyond four steps: compact, « ‹ » and « › »; the same buttons', () => {
    const nav = stepNav(5, 2, 2);
    expect([nav.before.short, nav.after.short]).toEqual(['‹', '›']);
    expect([nav.before.to, nav.after.to]).toEqual([1, 3]);
  });

  test('the name: « 2 » on a middle step up to four, « Étape 2/5 » beyond, « Étapes 2–3/5 » between', () => {
    expect(stepNav(4, 2, 2).name).toBe('3');
    expect([stepNav(4, 0, 0).name, stepNav(4, 3, 3).name, stepNav(4, -1, 1).name]).toEqual([null, null, null]);
    expect(stepNav(5, 1, 1).name).toBe('Étape 2/5');
    expect(stepNav(5, 0, 0).name).toBe('Étape 1/5');
    expect(stepNav(5, -1, 1).name).toBe('Étapes 2–3/5');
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

  test('between two steps: those two, nothing pressed', () => {
    const { store } = ballon([0, 2, 5, 9], 3);
    expect(words()).toEqual(['‹ Précédent', 'Suivant ›']);
    fireEvent.click(button('Suivant ›'));
    expect(frameIndexOf(store.getState())).toBe(5);
  });

  test('the name: the full row’s optional item, hidden from assistive technology; the group’s description', () => {
    ballon([0, 2, 4, 6, 9], 4);
    const name = steps().querySelector('.draw-banner-step');
    expect(name?.textContent).toBe('Étape 3/5');
    expect([name?.hasAttribute('data-optional'), name?.getAttribute('aria-hidden')]).toEqual([true, 'true']);
    expect(steps().getAttribute('aria-description')).toBe('Étape 3/5');
    expect(screen.getByRole('toolbar').hasAttribute('data-name')).toBe(false); // hidden until measured to fit
  });

  test('on an end of four steps, no name: the pressed end names itself', () => {
    ballon([0, 2, 5, 9], 0);
    expect(words()).toEqual(['◆ Début', 'Suivant ›']);
    expect(steps().hasAttribute('aria-description')).toBe(false);
  });

  test('five steps: compact, Précédent and Suivant by their chevron, no name (the group’s description says it)', () => {
    const { store } = ballon([0, 2, 4, 6, 9], 4, true);
    expect(words()).toEqual(['‹', '›']);
    expect(steps().getAttribute('aria-description')).toBe('Étape 3/5');
    fireEvent.click(button('Suivant ›'));
    expect(frameIndexOf(store.getState())).toBe(6);
  });
});
