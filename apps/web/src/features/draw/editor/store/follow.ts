// What follows a change of the document, in the same `set` as the change (store.ts `apply`, `settle`; level-moves.ts
// `goToStep`), so that no one ever reads a state that contradicts its document: within the open level, the strip's
// current frame and keys stay frames of its timeline (anim/selection.ts, `followFrames`; a move to another level sets
// them itself: `openPatch`), and an ink stroke chosen that left the document is chosen no more (tools/ink-pick.ts).
// Also the layers chosen when the editor opens: an animated document's top animated layer (spec draw-app « Une
// animation depuis zéro »).
import { sameLevel, type DrawDocument, type Id } from '@slopesque/draw';
import { followFrames } from '../anim/selection';
import { chosenStroke } from '../tools/ink-pick';
import { frameDoc, levelDoc } from './levels';
import type { EditorState } from './state';

/** The layers chosen when the editor opens: the top animated layer of an animated document, else none. */
export function startSelection(doc: DrawDocument): readonly Id[] {
  if (!doc.timeline) return [];
  const top = doc.layers.findLast(l => l.kind === 'frames');
  return top ? [top.id] : [];
}

/** The part of the state a change of the document is followed from. */
export type FollowState = Pick<EditorState, 'history' | 'level' | 'frame' | 'frameKeys' | 'playing' | 'stroke'>;

/** The store's patch `patch` (a new history, maybe another level) with what follows it in the state `s`. */
export function followed<P extends Partial<FollowState> & Pick<FollowState, 'history'>>(
  s: FollowState,
  patch: P,
): P & Partial<FollowState> {
  const next = { ...s, ...patch };
  if (next.history.present.doc === s.history.present.doc || !sameLevel(next.level, s.level)) return patch;
  const strip = followFrames(levelDoc(s), levelDoc(next), next);
  const after = { ...next, ...strip };
  const gone = after.stroke !== null && !chosenStroke(frameDoc(after), after.stroke);
  return { ...patch, ...strip, ...(gone ? { stroke: null } : {}) };
}
