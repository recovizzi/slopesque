// The layers' commands (the panel, its « ⋯ », the shortcuts Ctrl+E, Ctrl+G, F2, Alt+↑ / ↓), each the model's operation on the
// document through the store — one step of the history — or a change of the panel's state.
import {
  duplicateLayers,
  moveLayer,
  removeLayers,
  renameLayer,
  setHidden,
  setLocked,
  setLockRatio,
  type Id,
} from '@slopesque/draw';
import type { EditorStore } from '../store/state';
import { composeLayers } from '../levels/actions';
import { composeEntry } from '../levels/compose-entry';
import { mixLayers } from './mix';
import { stepLayers } from './model';
import { frameDoc, levelDoc } from '../store/levels';

/** A layer command of the editor's shortcuts (keys.ts). */
export type LayerCommand = 'mix' | 'compose' | 'rename' | 'raise' | 'lower';

const doc = (store: EditorStore) => frameDoc(store.getState());

export const showLayer = (store: EditorStore, id: Id, shown: boolean) =>
  store.getState().apply(setHidden(doc(store), id, !shown));

export const lockLayer = (store: EditorStore, id: Id, locked: boolean) =>
  store.getState().apply(setLocked(doc(store), id, locked));

export const lockRatio = (store: EditorStore, id: Id, locked: boolean) =>
  store.getState().apply(setLockRatio(doc(store), id, locked));

/** A new name (an empty one keeps the old); the renaming ends. */
export function renameTo(store: EditorStore, id: Id, name: string) {
  store.getState().set({ renaming: null });
  store.getState().apply(renameLayer(doc(store), id, name));
}

/** A row dropped at `index` of the list (0: the bottom). */
export const moveTo = (store: EditorStore, id: Id, index: number) =>
  store.getState().apply(moveLayer(doc(store), id, index));

export const stepChosen = (store: EditorStore, ids: readonly Id[], dir: 1 | -1) =>
  store.getState().apply(stepLayers(doc(store), ids, dir));

export function duplicateChosen(store: EditorStore, ids: readonly Id[]) {
  const d = doc(store);
  const r = duplicateLayers(d, ids, store.getState().profile);
  store.getState().apply(r, r.ok ? { select: r.ids } : { adding: d.layers.find(l => l.id === ids[0])?.kind });
}

export const removeChosen = (store: EditorStore, ids: readonly Id[]) =>
  store.getState().apply(removeLayers(doc(store), ids), { select: [] });

/** F2 and « Renommer »: the layer's name becomes a field (the panel opens if it is a pill). */
export const startRenaming = (store: EditorStore, id: Id) =>
  store.getState().set({ renaming: id, layerMenu: null, layersOpen: true });

/** A layer shortcut on the chosen layers. */
export function runLayerCommand(c: LayerCommand, store: EditorStore) {
  const sel = store.getState().selection;
  if (!sel.length) return;
  switch (c) {
    case 'mix':
      return void mixLayers(store, sel);
    case 'compose': {
      const s = store.getState();
      const entry = composeEntry(levelDoc(s), sel, s.level, s.profile);
      return entry && !entry.reason ? void composeLayers(store, sel) : undefined;
    }
    case 'rename':
      return startRenaming(store, sel.at(-1) ?? sel[0]);
    case 'raise':
      return void stepChosen(store, sel, 1);
    case 'lower':
      return void stepChosen(store, sel, -1);
  }
}
