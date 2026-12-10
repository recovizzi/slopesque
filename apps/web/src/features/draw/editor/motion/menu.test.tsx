// @vitest-environment happy-dom
// The evolution entries of the layer menu (spec « Évolution : le menu du calque »): « Supprimer l'étape » on the step of
// the current frame, « Retirer l'évolution » keeping its state; their reasons when greyed; one step of the history.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { FULL_PROFILE, setLocked, type DrawDocument } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { Menu } from '../../../../design';
import { EditorContext } from '../store/context';
import { levelDoc } from '../store/levels';
import { layerOf, storeOf } from '../test/docs';
import { evolving } from '../test/levels';
import { MotionMenuItems } from './MotionMenuItems';
import { NO_STEP, removeEntry, removeSteps, stopEntry, stopEvolutions, TWO_STEPS } from './menu';

/** The ballon with a middle step on frame 5 (index 4). */
function three() {
  const e = evolving(10);
  const motion = e.doc.layers.find(l => l.id === e.id)!.motion!;
  const mid = { ...motion.keys[0], frame: e.frames[4], pose: { ...motion.keys[1].pose } };
  const doc: DrawDocument = {
    ...e.doc,
    layers: e.doc.layers.map(l =>
      l.id === e.id ? { ...l, motion: { keys: [motion.keys[0], mid, motion.keys[1]] } } : l,
    ),
  };
  const store = storeOf(doc, FULL_PROFILE);
  store.getState().select([e.id]);
  const on = (i: number) => store.getState().set({ frame: e.frames[i], frameKeys: { a: e.frames[i], b: e.frames[i] } });
  return { ...e, doc, store, on };
}

describe('the entries’ rules', () => {
  test('« Supprimer l’étape »: a step on the frame; else a reason', () => {
    const { doc, id, frames } = three();
    expect(removeEntry(doc, [id], 4)).toMatchObject({ reason: null, layers: [id] });
    expect(removeEntry(doc, [id], 3)?.reason).toBe(NO_STEP);
    expect(removeEntry(doc, [id], 9)?.reason).toBeNull();
    expect(frames).toHaveLength(10);
  });

  test('at 2 steps it is greyed, saying to remove the evolution; a locked layer too; none evolving: no entry', () => {
    const e = evolving(10);
    expect(removeEntry(e.doc, [e.id], 0)?.reason).toBe(TWO_STEPS);
    const t = three();
    expect(removeEntry(setLocked(t.doc, t.id, true), [t.id], 4)?.reason).toBe('Calque verrouillé');
    expect(stopEntry(setLocked(e.doc, e.id, true), [e.id])?.reason).toBe('Calque verrouillé');
    const none = { ...e.doc, layers: e.doc.layers.map(l => ({ ...l, motion: null })) };
    expect(removeEntry(none, [e.id], 0)).toBeNull();
    expect(stopEntry(none, [e.id])).toBeNull();
  });
});

describe('the actions', () => {
  test('« Supprimer l’étape » on the middle step: 2 steps left, one step of the history, Annuler brings it back', () => {
    const { store, id, on } = three();
    on(4);
    removeSteps(store, [id]);
    const s = store.getState();
    expect(layerOf(levelDoc(s), id).motion!.keys).toHaveLength(2);
    expect(s.history.past).toHaveLength(1);
    act(() => s.undo());
    expect(layerOf(levelDoc(store.getState()), id).motion!.keys).toHaveLength(3);
  });

  test('« Retirer l’évolution »: the layer keeps the state of the current frame, one step of the history', () => {
    const { store, id, on } = three();
    on(6);
    stopEvolutions(store, [id]);
    const s = store.getState();
    expect(layerOf(levelDoc(s), id).motion).toBeNull();
    expect(s.history.past).toHaveLength(1);
    act(() => s.undo());
    expect(layerOf(levelDoc(store.getState()), id).motion).not.toBeNull();
  });
});

describe('in the layer menu', () => {
  test('the two entries; « Supprimer l’étape » greyed with its reason off a step, enabled on one', () => {
    const { store, on, id } = three();
    on(3);
    render(
      <EditorContext value={store}>
        <Menu label="Calque">
          <MotionMenuItems ids={[id]} onDone={() => {}} />
        </Menu>
      </EditorContext>,
    );
    const remove = screen.getByRole('menuitem', { name: 'Supprimer l’étape' });
    expect(remove.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByRole('menuitem', { name: 'Retirer l’évolution' }).getAttribute('aria-disabled')).toBeNull();
    act(() => on(4));
    expect(screen.getByRole('menuitem', { name: 'Supprimer l’étape' }).getAttribute('aria-disabled')).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Supprimer l’étape' }));
    expect(layerOf(levelDoc(store.getState()), id).motion!.keys).toHaveLength(2);
  });
});
