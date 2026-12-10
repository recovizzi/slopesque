// « Déplacer toute l'évolution » (openspec add-draw-motion decision 32, spec « Évolution : le menu du calque »): from
// the « ⋯ » of an evolving layer (or of several chosen, one at least evolving), the NEXT gesture only — moved,
// resized, turned, or the arrows held — goes to the chosen layers' whole evolutions: the funnel gives the frame edit
// the scope « Toutes » (store/levels.ts `frameEditOf`), every step moved, scaled or turned the same. Sélection is
// taken, the layers chosen; its options bar says « Toute l'évolution » with a ✕ (WholeMotionChip.tsx). The mode ends
// with the gesture (a change applied outside a gesture of many; the arrows: when the key is let go, `endGesture`), on
// Échap (before its other duties), on the ✕, and when the chosen layers, the frame, the level or the tool change.
import type { DrawDocument, EditorProfile, Id } from '@slopesque/draw';
import type { ApplyOptions, EditorState, EditorStore } from '../store/state';

/** Whether « Déplacer toute l'évolution » is offered for these layers (null: none of them evolves, or not by this
 *  profile), and why it can't be done: a chosen layer locked (several: named). */
export function wholeMotionEntry(
  view: DrawDocument,
  ids: readonly Id[],
  profile: EditorProfile,
): { reason: string | null } | null {
  const chosen = view.layers.filter(l => ids.includes(l.id));
  if (!profile.animation?.evolution || !view.timeline || !chosen.some(l => l.motion)) return null;
  const locked = chosen.find(l => l.locked);
  if (!locked) return { reason: null };
  return { reason: chosen.length > 1 ? `Calque verrouillé : ${locked.name}` : 'Calque verrouillé' };
}

/** The mode on, for these layers: Sélection taken, the layers chosen. */
export function startWholeMotion(store: EditorStore, ids: readonly Id[]) {
  const s = store.getState();
  s.setTool('select');
  s.select(ids);
  s.set({ wholeMotion: true });
}

/** The mode off (Échap, the ✕); false when it was not on. */
export function endWholeMotion(store: EditorStore): boolean {
  if (!store.getState().wholeMotion) return false;
  store.getState().set({ wholeMotion: false });
  return true;
}

/** What a change applied leaves of the mode: one outside a gesture of many (`o.gesture`) ends it. */
export const wholeAfter = (s: Pick<EditorState, 'wholeMotion'>, o: ApplyOptions): { wholeMotion?: false } =>
  s.wholeMotion && !o.gesture ? { wholeMotion: false } : {};

const sameIds = (a: readonly Id[], b: readonly Id[]) => a.length === b.length && a.every(id => b.includes(id));

/** Ends the mode when the chosen layers, the frame, the level or the tool change (the store's own subscription). */
export function followWholeMotion(store: EditorStore) {
  store.subscribe((s, prev) => {
    if (!s.wholeMotion || !prev.wholeMotion) return;
    const moved = s.frame !== prev.frame || s.level !== prev.level || s.tool !== prev.tool;
    if (moved || !sameIds(s.selection, prev.selection)) s.set({ wholeMotion: false });
  });
}
