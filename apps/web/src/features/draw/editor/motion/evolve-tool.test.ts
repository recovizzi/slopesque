// « Faire évoluer » leaves the drawing tool: the editor lands on the « Fin » with Sélection, so a drag moves the Fin
// instead of drawing another shape (as « Déplacer toute l'évolution » takes Sélection).
import { framesOf, makeShape } from '@slopesque/draw';
import { expect, test } from 'vitest';
import { animatedDoc } from '../test/anim';
import { plus, storeOf } from '../test/docs';
import { answerEvolveLength, evolve } from './start';

test('after « Faire évoluer » the tool is Sélection, whichever drawing tool was active', () => {
  let doc = animatedDoc(12);
  const shape = makeShape(doc, { shape: 'rect', w: 100, h: 50, strokeWidth: 2 }, { x: 100, y: 100 });
  doc = plus(doc, shape);
  const store = storeOf(doc);
  store.getState().select([shape.id]);
  store.getState().setTool('shapes');
  const first = framesOf(doc)[0].id;
  store.getState().set({ frame: first, frameKeys: { a: first, b: first } });
  evolve(store, [shape.id]);
  expect(answerEvolveLength(store, { count: 10, ms: 100 })).toBe(true);
  expect(store.getState().tool).toBe('select');
  expect(store.getState().selection).toEqual([shape.id]);
});
