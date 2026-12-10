// The evolution entries of the layer menu and of a ◆'s menu (spec « Évolution : le menu du calque »), as pure rules and
// the store's actions: « Retirer l'évolution » on every chosen layer that evolves, « Supprimer l'étape » on the
// step each chosen layer has on the current frame, each one step of the history (several layers: one step for all).
import { removeStep, stepIndices, stopMotion, type DrawDocument, type Id } from '@slopesque/draw';
import { currentMeasure } from '../fonts/measure';
import { frameIndexOf, levelDoc } from '../store/levels';
import type { EditorStore } from '../store/state';

export const LOCKED = 'Calque verrouillé';
export const NO_STEP = 'Aucune étape sur cette image';
export const TWO_STEPS = 'Une évolution garde 2 étapes — Retirer l’évolution';

/** The chosen layers that evolve, on the level's view. */
const evolving = (view: DrawDocument, ids: readonly Id[]) => view.layers.filter(l => ids.includes(l.id) && !!l.motion);

/** What an entry does: the layers it applies to (`steps`: each one's step index for « Supprimer l'étape »), and why it
 *  cannot be done when none (null: it can). */
export interface Entry {
  layers: readonly Id[];
  steps: ReadonlyMap<Id, number>;
  reason: string | null;
}

/** « Retirer l'évolution » on the chosen layers: offered when one of them evolves, greyed when all those are locked. */
export function stopEntry(view: DrawDocument, ids: readonly Id[]): Entry | null {
  const all = evolving(view, ids);
  if (!all.length) return null;
  const layers = all.filter(l => !l.locked).map(l => l.id);
  return { layers, steps: new Map(), reason: layers.length ? null : LOCKED };
}

/** « Supprimer l'étape » on the chosen layers, for the step each has on frame `index` (it keeps 2 at least). */
export function removeEntry(view: DrawDocument, ids: readonly Id[], index: number | null): Entry | null {
  const all = evolving(view, ids);
  if (!all.length) return null;
  const steps = new Map<Id, number>();
  for (const l of all) {
    const k = stepIndices(view, l).indexOf(index ?? -1);
    if (k >= 0 && !l.locked && (l.motion?.keys.length ?? 0) > 2) steps.set(l.id, k);
  }
  const reason = steps.size
    ? null
    : all.every(l => l.locked)
      ? LOCKED
      : all.some(l => stepIndices(view, l).includes(index ?? -1))
        ? TWO_STEPS
        : NO_STEP;
  return { layers: [...steps.keys()], steps, reason };
}

/** « Retirer l'évolution »: each layer keeps its state on the current frame, one step of the history. */
export function stopEvolutions(store: EditorStore, ids: readonly Id[]) {
  const s = store.getState();
  const view = levelDoc(s);
  const index = frameIndexOf(s);
  const entry = stopEntry(view, ids);
  if (index === null || !entry || entry.reason) return;
  const doc = entry.layers.reduce((d, id) => stopMotion(d, id, index, { measure: currentMeasure() }), view);
  s.apply(doc, { on: 'level' });
}

/** « Supprimer l'étape » of the current frame on each layer that has one, one step of the history. */
export function removeSteps(store: EditorStore, ids: readonly Id[]) {
  const s = store.getState();
  const view = levelDoc(s);
  const entry = removeEntry(view, ids, frameIndexOf(s));
  if (!entry || entry.reason) return;
  s.apply(
    entry.layers.reduce((d, id) => removeStep(d, id, entry.steps.get(id) ?? -1), view),
    { on: 'level' },
  );
}
