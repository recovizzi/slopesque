// A window waiting for an answer (`EditorState.ask`): the feature opens it, the editor's habillage shows the window of
// its kind, and the answer ends the wait. One window at a time, never replaced: `askEditor` (the promise form, which
// resolves with what the window answers and closes it) waits for the open one to close before it opens its own — an
// animation imported while another window is open (its decoding takes a while, the editor stays usable) asks after
// it —; `showAsk` (a window without a promise: « Ajouter des images », « Enchaîner ») does not open over another.
import type { EditorAsk, EditorStore } from './state';

/** Opens the window `make` describes, given the `answer` function that closes it, once no other is open; resolves
 *  with the answer. */
export const askEditor = <A>(store: EditorStore, make: (answer: (a: A) => void) => EditorAsk): Promise<A> =>
  new Promise(resolve => {
    const open = () => {
      const ask = make(a => {
        if (store.getState().ask === ask) store.getState().set({ ask: null });
        resolve(a);
      });
      store.getState().set({ ask });
    };
    if (!store.getState().ask) return open();
    const stop = store.subscribe(() => {
      if (store.getState().ask) return; // the state now, not the one notified: a window opened meanwhile waits too
      stop();
      open();
    });
  });

/** Opens a window that ends no wait; false when another is open (it stays). */
export function showAsk(store: EditorStore, ask: EditorAsk): boolean {
  if (store.getState().ask) return false;
  store.getState().set({ ask });
  return true;
}
