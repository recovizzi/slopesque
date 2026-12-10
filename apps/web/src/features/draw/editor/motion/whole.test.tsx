// @vitest-environment happy-dom
// « Déplacer toute l'évolution » (spec « Évolution : le menu du calque », scenario « Déplacer toute l'évolution »):
// offered in the « ⋯ » of an evolving layer (greyed « Calque verrouillé »); for the next gesture only, every step
// moves and none is added; Sélection's options bar says « Toute l'évolution » with a ✕; the mode ends with the gesture
// (the arrows: when the key is let go), on Échap, on the ✕, with another frame, other chosen layers or another tool.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FULL_PROFILE, setLocked, translateLayers, type Id } from '@slopesque/draw';
import { afterEach, describe, expect, test } from 'vitest';
import { runCommand } from '../commands';
import { handleEditorKey } from '../keyboard';
import { LayerMenu } from '../layers/LayerMenu';
import { OptionsBar } from '../overlay/OptionsBar';
import { EditorContext } from '../store/context';
import { frameDoc, levelDoc } from '../store/levels';
import type { EditorStore } from '../store/state';
import { layerOf, storeOf } from '../test/docs';
import { evolving } from '../test/levels';
import { toolsFor } from '../tools/registry';
import { selectTool } from '../tools/select';
import { startWholeMotion, wholeMotionEntry } from './whole';

afterEach(cleanup);

/** The ballon from (100, 100) on frame 1 to (280, 100) on frame 10, the editor on frame 5, the mode on. */
function ballon(on = true) {
  const e = evolving(10);
  const store = storeOf(e.doc);
  const s = store.getState();
  s.set({ frame: e.frames[9], frameKeys: { a: e.frames[9], b: e.frames[9] } });
  s.apply(translateLayers(frameDoc(store.getState()), [e.id], 180, 0));
  store.getState().set({ frame: e.frames[4], frameKeys: { a: e.frames[4], b: e.frames[4] } });
  if (on) startWholeMotion(store, [e.id]);
  return { ...e, store };
}

const keys = (store: EditorStore, id: Id) => layerOf(levelDoc(store.getState()), id).motion!.keys;
const escape = (store: EditorStore) => {
  const e = {
    key: 'Escape',
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    target: null,
    defaultPrevented: false,
    repeat: false,
    preventDefault() {},
  };
  handleEditorKey(e, store, { root: null, tools: toolsFor(FULL_PROFILE), session: null });
};

describe('« Déplacer toute l’évolution »', () => {
  test('offered when a chosen layer evolves; greyed on a locked one, named among several', () => {
    const { store, id, doc } = ballon(false);
    const view = frameDoc(store.getState());
    expect(wholeMotionEntry(view, [id], FULL_PROFILE)).toEqual({ reason: null });
    expect(wholeMotionEntry(doc, [doc.layers[0].id], FULL_PROFILE)).toBeNull();
    const locked = setLocked(view, id, true);
    expect(wholeMotionEntry(locked, [id], FULL_PROFILE)).toEqual({ reason: 'Calque verrouillé' });
    const name = layerOf(locked, id).name;
    expect(wholeMotionEntry(locked, [doc.layers[0].id, id], FULL_PROFILE)).toEqual({
      reason: `Calque verrouillé : ${name}`,
    });
  });

  test('on frame 5, moved 50 px down: the Début and the Fin 50 px lower, no step added; the mode ends', () => {
    const { store, id } = ballon();
    expect(store.getState()).toMatchObject({ wholeMotion: true, tool: 'select', selection: [id] });
    store.getState().apply(translateLayers(frameDoc(store.getState()), [id], 0, 50));
    expect(keys(store, id).map(k => [k.pose.t.x, k.pose.t.y])).toEqual([
      [100, 150],
      [280, 150],
    ]);
    expect(store.getState().wholeMotion).toBe(false);
    store.getState().apply(translateLayers(frameDoc(store.getState()), [id], 0, 50));
    expect(keys(store, id)).toHaveLength(3); // the next gesture puts a step
  });

  test('the arrows held: one gesture, the mode ends when the key is let go', () => {
    const { store, id } = ballon();
    runCommand({ kind: 'nudge', dx: 0, dy: 10 }, store);
    runCommand({ kind: 'nudge', dx: 0, dy: 10 }, store);
    expect(store.getState().wholeMotion).toBe(true);
    store.getState().endGesture();
    expect(store.getState().wholeMotion).toBe(false);
    expect(keys(store, id).map(k => k.pose.t.y)).toEqual([120, 120]);
  });

  test('Échap ends it first, the layer still chosen; another frame, other layers or another tool end it', () => {
    const { store, id, frames } = ballon();
    escape(store);
    expect(store.getState()).toMatchObject({ wholeMotion: false, selection: [id] });
    startWholeMotion(store, [id]);
    store.getState().set({ frame: frames[5], frameKeys: { a: frames[5], b: frames[5] } });
    expect(store.getState().wholeMotion).toBe(false);
    startWholeMotion(store, [id]);
    store.getState().select([]);
    expect(store.getState().wholeMotion).toBe(false);
    startWholeMotion(store, [id]);
    store.getState().setTool('brush');
    expect(store.getState().wholeMotion).toBe(false);
  });

  test('the menu entry turns it on; the options bar says « Toute l’évolution », its ✕ ends it', () => {
    const { store, id } = ballon(false);
    store.getState().set({ layerMenu: id });
    render(
      <EditorContext value={store}>
        <LayerMenu row={id} />
        <OptionsBar tool={selectTool} compact={false} />
      </EditorContext>,
    );
    expect(screen.queryByText('Toute l’évolution')).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Déplacer toute l’évolution' }));
    expect(store.getState().wholeMotion).toBe(true);
    expect(screen.getByText('Toute l’évolution')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ne plus déplacer toute l’évolution (Échap)' }));
    expect(store.getState().wholeMotion).toBe(false);
    expect(screen.queryByText('Toute l’évolution')).toBeNull();
  });
});
