// « Enchaîner » (openspec add-draw-motion, spec « Évolution : enchaîner »; proposal choice 29): the banner's button
// asks the window « Enchaîner une évolution » (the store's `ask` of kind `chain`), whose answer — a number of frames
// after the « Fin » — is the model's `chainMotion` on the level's view, one step; then the editor goes to the new
// « Fin », the layer chosen. The passage takes the last ease chosen.
import { chainMotion, chainRefusal, type Id } from '@slopesque/draw';
import { refusalReason } from '../overlay/refusals';
import { goToFrame } from '../anim/selection';
import { levelDoc } from '../store/levels';
import { showAsk } from '../store/ask';
import type { EditorState, EditorStore } from '../store/state';

/** Why « Enchaîner » is greyed on the layer (« 8 étapes au plus », « Un calque est verrouillé »); null: it can be. */
export function chainReason(s: EditorState, id: Id): string | null {
  const r = chainRefusal(levelDoc(s), id);
  return r && refusalReason(r);
}

/** The banner's « Enchaîner »: its window opened on the layer. */
export const askChain = (store: EditorStore, id: Id) => showAsk(store, { kind: 'chain', layer: id });

/** The window's answer: `count` frames after the « Fin » (null: cancelled); true when the passage was chained. */
export function answerChain(store: EditorStore, count: number | null): boolean {
  const s = store.getState();
  const ask = s.ask?.kind === 'chain' ? s.ask : null;
  if (ask) s.set({ ask: null });
  if (!ask || count === null) return false;
  const r = chainMotion(levelDoc(s), ask.layer, count, s.lastEase, s.profile);
  if (!s.apply(r, { on: 'level', select: [ask.layer] }) || !r.ok || !r.end) return false;
  goToFrame(store, r.end);
  return true;
}
