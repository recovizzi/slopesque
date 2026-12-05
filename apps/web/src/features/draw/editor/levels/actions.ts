// The compositions' actions of the layers panel (spec « Composition : créer », « entrer et appliquer », « le temps »):
// « Animer ce calque » / « Animer ensemble » (the model's `compose` on the open level, one step, then the editor goes
// into the new composition), « Ouvrir la composition » (a double click on its row or on the canvas: levels/
// useOpenComp.ts), « En boucle » / « Une fois » (its menu or its badge, one step). A canvas larger than an
// animation's side refuses with « Réduire à 800 px », which resizes the canvas and composes in the same step.
import { compose, composeRefusal, levelView, setPlayback, withinLevel, type Id, type Playback } from '@slopesque/draw';
import { fitForAnimation } from '../anim/animate';
import { levelDoc, rootDoc } from '../store/levels';
import type { EditorStore } from '../store/store';

/** Opens the composition `id` of the open level. */
export function openComp(store: EditorStore, id: Id) {
  const s = store.getState();
  if (s.profile.comp) s.enterLevel([...s.level, id]);
}

/** The chosen layers into a new composition, opened; `resize`: the canvas brought to the animation's side first
 *  (the limit note's « Réduire à 800 px »). False: refused (its notice said). */
export function composeLayers(store: EditorStore, ids: readonly Id[], resize = false): boolean {
  const s = store.getState();
  const root = resize ? fitForAnimation(rootDoc(s), s.profile) : rootDoc(s);
  const view = levelView(root, s.level);
  if (!view) return false;
  const refusal = composeRefusal(view, ids, s.level, s.profile);
  if (refusal) {
    s.set({ notice: { kind: 'limit', refusal, adding: null, retry: () => composeLayers(store, ids, true) } });
    return false;
  }
  const made = withinLevel(root, s.level, v => compose(v, ids, s.level, s.profile), s.profile);
  if (!s.apply(made, { on: 'root', adding: 'comp' }) || !made.ok || !made.id) return false;
  if (resize) s.set({ notice: null });
  return store.getState().enterLevel([...s.level, made.id]);
}

/** « En boucle » / « Une fois (puis la dernière image) » of the composition `id` (one step). */
export function playCompAs(store: EditorStore, id: Id, playback: Playback) {
  const s = store.getState();
  s.apply(setPlayback(levelDoc(s), id, playback), { on: 'level' });
}
