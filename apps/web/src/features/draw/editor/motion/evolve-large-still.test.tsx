// @vitest-environment happy-dom
// « Faire évoluer » on a still drawing larger than an animation's side (« Libre » 1024 × 768, « Carré » 1024, « Large »
// 1280: every default format but the small ones): the project must become an animation of the length chosen with the
// evolution on it (spec « Évolution : faire évoluer un calque »: « dans un projet animé (ou fixe : il devient
// animé) », « Un projet fixe devient une animation de la durée et du rythme choisis, sans calque animé ajouté »). The
// size limit may ask « Réduire à 800 px » first (as « Animer » and « Animer ce calque » do), but that answer must then
// make the evolution — not a bare one-frame « Animer » that drops it.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { makeShape } from '@slopesque/draw';
import { afterEach, expect, test } from 'vitest';
import { LimitNote } from '../overlay/LimitNote';
import { EditorContext } from '../store/context';
import { levelDoc, rootDoc } from '../store/levels';
import { blank, plus, storeOf } from '../test/docs';
import { answerEvolveLength, evolve } from './start';

afterEach(cleanup);

test('a still « Libre » drawing (1024 × 768): « Faire évoluer » 1 s gives the evolution, through « Réduire » if asked', () => {
  let d = blank();
  const shape = makeShape(d, { shape: 'rect', w: 100, h: 50, strokeWidth: 2 }, { x: 300, y: 300 });
  d = plus(d, shape);
  const store = storeOf(d);
  store.getState().select([shape.id]);
  render(
    <EditorContext value={store}>
      <LimitNote />
    </EditorContext>,
  );
  act(() => {
    evolve(store, [shape.id]);
    answerEvolveLength(store, { count: 10, ms: 100 });
  });
  const reduce = screen.queryByRole('button', { name: /^Réduire à/ });
  if (reduce) fireEvent.click(reduce);
  const view = levelDoc(store.getState());
  expect(view.timeline?.frames.length).toBe(10);
  expect(view.layers.map(l => l.kind)).toEqual(['shape']);
  expect(view.layers[0].motion?.keys.length).toBe(2);
});

test('« Réduire » reduces the canvas and makes the evolution in one undo step, the note gone', () => {
  let d = blank();
  const shape = makeShape(d, { shape: 'rect', w: 100, h: 50, strokeWidth: 2 }, { x: 300, y: 300 });
  d = plus(d, shape);
  const store = storeOf(d);
  const before = rootDoc(store.getState());
  act(() => {
    evolve(store, [shape.id]);
    answerEvolveLength(store, { count: 10, ms: 100 });
  });
  expect(store.getState().notice?.retry).toBeTypeOf('function');
  act(() => store.getState().notice?.retry?.());
  const s = store.getState();
  expect(Math.max(rootDoc(s).canvas.width, rootDoc(s).canvas.height)).toBeLessThanOrEqual(800);
  expect(s.notice).toBeNull();
  act(() => s.undo());
  expect(rootDoc(store.getState())).toEqual(before);
});
