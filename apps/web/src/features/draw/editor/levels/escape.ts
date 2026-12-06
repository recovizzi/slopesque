// Échap leaving a composition (spec « Composition : entrer et appliquer »): only when there is nothing else to close or
// to deselect — no chosen layer, no notice, no chosen stroke, nothing open over the canvas (a menu, a popover, a
// window, the layers' drawer: each closes on Escape by itself) —, then up one level, the key taken (the panel's own
// Escape, which would close the panel, never sees it).
import type { EditorStore } from '../store/store';

/** What is open and closes on Escape by itself, in the editor's page (the layers panel unfolded is not: its fold
 *  button says it, Escape never folds it). */
const OPEN =
  '[role="menu"], [role="dialog"], [role="alertdialog"], [aria-expanded="true"]:not(.draw-layers-fold), .draw-layerbox.is-open';

/** True when something over the editor is open: Escape is its own (it closes it), the editor neither deselects nor
 *  leaves a level — deselecting could unmount the open piece (the banner's menus) before it sees the key, which then
 *  closed the whole panel. */
export function escapeOpen(root: HTMLElement | null): boolean {
  return !!root?.ownerDocument.querySelector(OPEN);
}

/** Called on the editor's Escape before it deselects: true when it went up one level (the key is taken). */
export function escapeLeaves(store: EditorStore, root: HTMLElement | null): boolean {
  const s = store.getState();
  if (!s.level.length || s.selection.length || s.notice || s.stroke) return false;
  if (escapeOpen(root)) return false;
  return s.leaveLevel();
}
