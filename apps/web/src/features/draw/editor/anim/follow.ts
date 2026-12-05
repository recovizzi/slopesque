// The strip's state following the document (store/store.ts calls it once per store): after an action, an undo or a
// redo, the current frame and the selection's keys stay frames of the open level's timeline (anim/selection.ts,
// `followFrames`; a move to another level sets them itself: store/level-moves.ts); and an animated document opens with
// its animated layer chosen (spec draw-app « Une animation depuis zéro »).
import { sameLevel, type DrawDocument, type Id } from '@slopesque/draw';
import { levelDoc } from '../store/levels';
import type { EditorStore } from '../store/store';
import { followFrames } from './selection';

/** The layers chosen when the editor opens: the top animated layer of an animated document, else none. */
export function startSelection(doc: DrawDocument): readonly Id[] {
  if (!doc.timeline) return [];
  const top = doc.layers.findLast(l => l.kind === 'frames');
  return top ? [top.id] : [];
}

export function followTimeline(store: EditorStore): () => void {
  return store.subscribe((next, prev) => {
    if (next.history.present.doc === prev.history.present.doc || !sameLevel(next.level, prev.level)) return;
    const patch = followFrames(levelDoc(prev), levelDoc(next), next);
    if (patch) next.set(patch);
  });
}
