// @vitest-environment happy-dom
// The editor's keyboard without React: the host's Ctrl+S, the space that pans, the active tool's own keys, the
// shortcuts, and Escape's order.
import { FULL_PROFILE } from '@slopesque/draw';
import { describe, expect, test, vi } from 'vitest';
import { handleEditorKey, type EditorKeyEvent, type KeyHost } from './keyboard';
import { toolsFor } from './tools/registry';
import { storeOf, withRects } from './test/docs';

const press = (key: string, mods: Partial<EditorKeyEvent> = {}): EditorKeyEvent & { prevented: boolean } => {
  const e = {
    key,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    target: null,
    defaultPrevented: false,
    repeat: false,
    prevented: false,
    preventDefault() {
      e.prevented = true;
    },
    ...mods,
  };
  return e;
};
const host = (o: Partial<KeyHost> = {}): KeyHost => ({
  root: null,
  tools: toolsFor(FULL_PROFILE),
  session: null,
  ...o,
});

describe('the editor’s keyboard', () => {
  test('Ctrl+S is the host’s, once per press, and the browser’s own is prevented', () => {
    const store = storeOf(withRects(1));
    const save = vi.fn();
    const e = press('s', { ctrlKey: true });
    handleEditorKey(e, store, host({ onSaveShortcut: save }));
    expect(save).toHaveBeenCalledTimes(1);
    expect(e.prevented).toBe(true);
    handleEditorKey(press('s', { ctrlKey: true, repeat: true }), store, host({ onSaveShortcut: save }));
    expect(save).toHaveBeenCalledTimes(1);
  });

  test('a key the active tool takes never reaches the shortcuts', () => {
    const store = storeOf(withRects(2));
    const [a] = store.getState().history.present.doc.layers;
    store.getState().select([a.id]);
    const session = { down() {}, move() {}, up() {}, key: vi.fn(() => true) };
    const e = press('Delete');
    handleEditorKey(e, store, host({ session }));
    expect(session.key).toHaveBeenCalled();
    expect(e.prevented).toBe(true);
    expect(store.getState().history.present.doc.layers).toHaveLength(2);
  });

  test('a shortcut runs its command and prevents the key', () => {
    const store = storeOf(withRects(2));
    store.getState().select([store.getState().history.present.doc.layers[0].id]);
    const e = press('Delete');
    handleEditorKey(e, store, host());
    expect(e.prevented).toBe(true);
    expect(store.getState().history.present.doc.layers).toHaveLength(1);
  });

  test('Escape deselects and cancels the session, and is taken only when it had something to do', () => {
    const store = storeOf(withRects(2));
    const cancel = vi.fn();
    const session = { down() {}, move() {}, up() {}, cancel };
    const nothing = press('Escape');
    handleEditorKey(nothing, store, host({ session }));
    expect(nothing.prevented).toBe(false);
    store.getState().select([store.getState().history.present.doc.layers[0].id]);
    const taken = press('Escape');
    handleEditorKey(taken, store, host({ session }));
    expect(taken.prevented).toBe(true);
    expect(store.getState().selection).toEqual([]);
    expect(cancel).toHaveBeenCalledTimes(2);
  });

  test('a key typed in a field is not the editor’s', () => {
    const store = storeOf(withRects(2));
    store.getState().select([store.getState().history.present.doc.layers[0].id]);
    const input = document.createElement('input');
    handleEditorKey(press('Delete', { target: input }), store, host());
    expect(store.getState().history.present.doc.layers).toHaveLength(2);
  });
});
