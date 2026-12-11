// Pasting an evolving layer where no layer evolves (its original deleted, or another level): the copy is the state of
// the frame it was taken on, but its evolution is kept — the layer must still reflect its « Début ».
import { describe, expect, test } from 'vitest';
import { layerAt, parseDocument, poseOf, translateLayers } from '@slopesque/draw';
import { frameDoc, levelDoc, rootDoc } from '../store/levels';
import { storeOf } from '../test/docs';
import { evolving } from '../test/levels';
import { duplicateChosen, removeChosen } from './actions';
import { keepCopy, pasteCopied } from './clipboard';

/** An evolving rectangle (frames 1 → 10) whose « Fin » is 450 px to the right, copied on frame 5. */
function copiedOnFrame5() {
  const e = evolving(10);
  const store = storeOf(e.doc);
  const at = (i: number) => store.getState().set({ frame: e.frames[i], frameKeys: { a: e.frames[i], b: e.frames[i] } });
  at(9);
  store.getState().apply(translateLayers(frameDoc(store.getState()), [e.id], 450, 0));
  at(4);
  store.getState().select([e.id]);
  keepCopy(store);
  return { store, e, at };
}

describe('paste of an evolving layer', () => {
  test('after its original is deleted: reflects its Début, frame 1 shows the Début', () => {
    const { store, e } = copiedOnFrame5();
    removeChosen(store, [e.id]);
    expect(pasteCopied(store)).toBe(true);
    const view = levelDoc(store.getState());
    const pasted = view.layers.find(l => l.motion)!;
    expect(poseOf(pasted)).toEqual(pasted.motion!.keys[0].pose);
    expect(layerAt(view, pasted, 0).t.x).toBe(100);
  });

  test('the saved project reopens', () => {
    const { store, e } = copiedOnFrame5();
    removeChosen(store, [e.id]);
    pasteCopied(store);
    const saved = JSON.parse(JSON.stringify(rootDoc(store.getState())));
    expect(parseDocument(saved)).toMatchObject({ ok: true });
  });

  test('a duplicate made on frame 5 reflects its Début too', () => {
    const { store, e } = copiedOnFrame5();
    duplicateChosen(store, [e.id]);
    const view = levelDoc(store.getState());
    const copy = view.layers.filter(l => l.motion).at(-1)!;
    expect(copy.id).not.toBe(e.id);
    expect(poseOf(copy)).toEqual(copy.motion!.keys[0].pose);
    expect(parseDocument(JSON.parse(JSON.stringify(rootDoc(store.getState()))))).toMatchObject({ ok: true });
  });
});
