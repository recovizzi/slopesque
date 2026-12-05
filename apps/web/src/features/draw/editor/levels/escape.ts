// Échap leaving a composition (spec « Composition : entrer et appliquer »): only when there is nothing else to close or
// to deselect — no chosen layer, no notice, no chosen stroke before the key, and nothing above the canvas (a menu, a
// popover, a window: they take Escape on the window, after the editor, marking it handled) — then up one level.
import type { EditorStore } from '../store/store';

/** Called before the editor's own Escape (`deselect`): leaves the level once the key went everywhere, if nothing
 *  else took it. */
export function escapeLeaves(store: EditorStore, key: Event) {
  const s = store.getState();
  if (!s.level.length || s.selection.length || s.notice || s.stroke) return;
  setTimeout(() => {
    if (!key.defaultPrevented) store.getState().leaveLevel();
  });
}
