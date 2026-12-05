// The strip's state following the document (store/store.ts calls it once per store): after an action, an undo or a
// redo, the current frame and the selection's keys stay frames of the timeline (anim/selection.ts, `followFrames`);
// and an animated document opens with its animated layer chosen (spec draw-app « Une animation depuis zéro »).
import type { DrawDocument, Id } from '@slopesque/draw';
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
    if (next.history.present.doc === prev.history.present.doc) return;
    const patch = followFrames(prev.history.present.doc, next.history.present.doc, next);
    if (patch) next.set(patch);
  });
}
