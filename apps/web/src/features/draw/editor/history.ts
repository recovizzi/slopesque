// Annuler and Rétablir, contextual (spec draw-app « Annuler et rétablir contextuels »): the drawing's history, unless
// the host gives its own (host.ts `HostHistory`: the rich text's, while it is written) — then the buttons and the keys
// are its, and the drawing's steps wait for its writing to end.
import type { EditorStoreState, EditorStore } from './store/state';

export const canUndo = (s: EditorStoreState) =>
  s.host.history ? s.host.history.can().undo : s.history.past.length > 0;
export const canRedo = (s: EditorStoreState) =>
  s.host.history ? s.host.history.can().redo : s.history.future.length > 0;

export function undoNow(store: EditorStore) {
  const s = store.getState();
  if (s.host.history) s.host.history.undo();
  else s.undo();
}

export function redoNow(store: EditorStore) {
  const s = store.getState();
  if (s.host.history) s.host.history.redo();
  else s.redo();
}
