// « Aussi sur » (spec draw-app « Frise : « Aussi sur » »; design.md § 12), pure and store-side: after an action of the
// scope done on fewer frames than the selection or the whole strip — a stroke of the brush or the eraser, « Mixer dans
// l'animation », « Durée… » — the strip offers to do **the same action** on the frames that miss: the same stamps
// added to the other cells (nothing copied), the same delay. Each button is one step of the history; the frames it
// touched are circled for a moment (`flash`) and their number said. The offer stays until the next change of the
// document (the store's `apply`, undo and redo drop it).
import { framesOf, restampFrames, setDelays, type DrawDocument, type Id, type OpResult } from '@slopesque/draw';
import type { EditorStore } from '../store/state';
import { scopeFrames } from './scope';
import { selectedFrames } from './selection';
import { levelDoc } from '../store/levels';

export type Reapply =
  | { kind: 'stamp'; layer: Id; stamps: readonly Id[]; frames: readonly Id[] }
  | { kind: 'delay'; ms: number; frames: readonly Id[] };

/** The frames a reapply touched, circled for a moment, and how many. */
export interface Flash {
  frames: readonly Id[];
}

/** The two buttons: the frames each one would reach (null: none to add, or it is the same as the other one). */
export interface AlsoOptions {
  selection: Id[] | null;
  all: Id[] | null;
}

type StripSlice = Pick<ReturnType<EditorStore['getState']>, 'frame' | 'frameKeys'>;

/** The frames of the selection / of the strip that the action did not reach. */
export function alsoOptions(doc: DrawDocument, r: Reapply, s: StripSlice): AlsoOptions {
  const done = new Set(r.frames);
  const missing = (ids: readonly Id[]) => ids.filter(id => !done.has(id));
  const every = framesOf(doc).map(f => f.id);
  const chosen = selectedFrames(doc, s);
  const bySelection = chosen.length > 1 && chosen.length < every.length ? missing(chosen) : [];
  const byAll = missing(every);
  return {
    selection: bySelection.length ? bySelection : null,
    all: byAll.length ? byAll : null,
  };
}

/** The offer after an action done on `r.frames` (none when there is nothing to add: the offer is dropped). */
export function rememberReapply(store: EditorStore, r: Reapply): void {
  const s = store.getState();
  const o = alsoOptions(levelDoc(s), r, s);
  store.getState().set({ reapply: o.selection || o.all ? r : null });
}

/** The action again on the frames that miss, as one step; the offer goes on with what is still missing. */
export function runReapply(store: EditorStore, target: 'selection' | 'all'): boolean {
  const s = store.getState();
  const r = s.reapply;
  if (!r) return false;
  const doc = levelDoc(s);
  const ids = alsoOptions(doc, r, s)[target];
  if (!ids) return false;
  const next: DrawDocument | OpResult =
    r.kind === 'stamp' ? restampFrames(doc, r.layer, r.stamps, ids) : setDelays(doc, ids, r.ms, s.profile);
  if (!s.apply(next, { on: 'level' })) return false;
  rememberReapply(store, { ...r, frames: [...r.frames, ...ids] });
  store.getState().set({ flash: { frames: ids } });
  return true;
}

/** « 13 images » / « 1 image »: what a reapply said it touched. */
export const flashWords = (n: number) => `${n} image${n > 1 ? 's' : ''}`;

/** The frames an action goes to now (the store's scope). */
export const scoped = (store: EditorStore): Id[] => {
  const s = store.getState();
  return scopeFrames(levelDoc(s), s.scope, s.frame, s.frameKeys);
};
