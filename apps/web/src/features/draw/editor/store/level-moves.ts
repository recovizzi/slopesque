// The editor going from level to level (openspec add-draw-motion, design.md § 10, § 11): entering a composition (its
// frame the one it shows at its parent's, no layer chosen), leaving it for its parent (`fitParentTimeline`: a parent
// still or of one frame takes the composition's delays, one step done at the parent's level), and an undo or a redo
// taking the editor to its step's level (entering and leaving are not steps; within a level, the strip and the chosen
// stroke follow in the same `set`: store/follow.ts). The level left keeps its frame, strip, scope and chosen layers
// (store/levels.ts, `LevelMemory`) for when the editor comes back.
import { fitParentTimeline, levelView, push, sameLevel, type HistoryMove, type LevelPath } from '@slopesque/draw';
import { followed } from './follow';
import { levelDoc, openPatch, presentIn, rootDoc } from './levels';
import type { EditorStore } from './state';

/** The history after an undo or a redo, the editor at the level of its step. */
export function goToStep(store: EditorStore, move: HistoryMove) {
  const s = store.getState();
  const { history, level } = move;
  if (history === s.history) return;
  if (sameLevel(level, s.level)) {
    const selection = presentIn(levelDoc({ history, level }), s.selection);
    return store.setState(followed(s, { history, selection, reapply: null }));
  }
  store.setState(followed(s, { history, ...openPatch({ ...s, history }, level, 'back') }));
}

/** Up one level (see `EditorActions.leaveLevel`). */
export function leaveLevel(store: EditorStore): boolean {
  const s = store.getState();
  if (!s.level.length) return false;
  const parent = s.level.slice(0, -1);
  const root = rootDoc(s);
  const fitted = fitParentTimeline(root, s.level);
  const history = fitted === root ? s.history : push(s.history, fitted, parent);
  store.setState({ history, ...openPatch({ ...s, history }, parent, 'back') });
  return true;
}

/** The level at `path` opened (see `EditorActions.enterLevel`): up to the levels both share, then down to it. */
export function enterLevel(store: EditorStore, path: LevelPath): boolean {
  const s = store.getState();
  if (sameLevel(path, s.level) || !levelView(rootDoc(s), path)) return false;
  let shared = 0;
  while (shared < Math.min(path.length, s.level.length) && path[shared] === s.level[shared]) shared++;
  while (store.getState().level.length > shared) leaveLevel(store);
  for (let n = shared + 1; n <= path.length; n++)
    store.setState(openPatch(store.getState(), path.slice(0, n), 'enter'));
  return true;
}
