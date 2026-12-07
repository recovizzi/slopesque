// A window waiting for an answer (`EditorState.ask`): the feature opens it, the editor's habillage shows the window of
// its kind, and the answer ends the wait. `askEditor` is the promise form: it resolves with what the window answers and
// closes it.
import type { EditorAsk, EditorStore } from './state';

/** Opens the window `make` describes, given the `answer` function that closes it; resolves with the answer. */
export const askEditor = <A>(store: EditorStore, make: (answer: (a: A) => void) => EditorAsk): Promise<A> =>
  new Promise(resolve =>
    store.getState().set({
      ask: make(a => {
        store.getState().set({ ask: null });
        resolve(a);
      }),
    }),
  );
