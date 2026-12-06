// Copying and pasting layers (spec draw-app « Calques : copier et coller »; proposal choice 27). Ctrl+C (the editor's
// `copy` event) or « Copier » keeps a copy of the chosen layers as the current frame shows them (the model's
// `layerCopy`) in the store (`copied`), numbered, and writes that number into the system's clipboard under a type of
// our own (`LAYERS_TYPE`), nothing else. Ctrl+V (the editor's `paste` event) pastes the layers only while the clipboard
// still holds the number of the last copy: any copy made elsewhere since (an image, a text) replaced it, so it is the
// image's paste then (import/useImports.ts) — no time to compare, no guess. « Coller » pastes the editor's copy. A
// paste is the model's `pasteLayers` on the open level: one step, the copies chosen, visible on the scope (`onScope`).
import { layerCopy, newId, pasteLayers, type Id, type LayerCopy } from '@slopesque/draw';
import { copyData } from '../../../../lib/clipboard';
import { frameDoc } from '../store/levels';
import type { EditorStore } from '../store/store';

/** The type of the marker written into the system's clipboard. */
export const LAYERS_TYPE = 'application/x-slopesque-layers';

/** The editor's last copy: its number (the marker) and the layers. */
export interface CopiedLayers {
  token: string;
  copy: LayerCopy;
}

/** The layers `ids` of the open level (default: the chosen ones) kept as the editor's copy; null: none. */
export function keepCopy(store: EditorStore, ids?: readonly Id[]): CopiedLayers | null {
  const s = store.getState();
  const copy = layerCopy(frameDoc(s), ids ?? s.selection);
  if (!copy) return null;
  const copied = { token: newId(), copy };
  store.setState({ copied });
  return copied;
}

/** The editor's `copy` event (Ctrl+C with the focus, not in a field): the chosen layers copied, the marker written;
 *  false when it is not the editor's (nothing chosen, a field, a text being written). */
export function copyEvent(
  store: EditorStore,
  e: { clipboardData: Pick<DataTransfer, 'setData'> | null; preventDefault(): void },
) {
  const data = e.clipboardData;
  const copied = data && keepCopy(store);
  if (!data || !copied) return false;
  data.setData(LAYERS_TYPE, copied.token);
  e.preventDefault();
  return true;
}

/** « Copier » of a layer's « ⋯ »: the layers copied, the marker written by a copy command of its own. */
export function copyLayers(store: EditorStore, ids: readonly Id[]) {
  const copied = keepCopy(store, ids);
  if (copied) copyData(LAYERS_TYPE, copied.token);
}

/** The editor's copy pasted into the open level (« Coller », or Ctrl+V with its marker); false: no copy, or refused
 *  (the limit's notice shown). */
export function pasteCopied(store: EditorStore): boolean {
  const s = store.getState();
  if (!s.copied) return false;
  const r = pasteLayers(frameDoc(s), s.copied.copy, s.level, s.profile);
  const adding = s.copied.copy.layers[0]?.kind;
  return s.apply(r, r.ok ? { select: r.ids, adding, onScope: true } : { adding });
}

/** Does the clipboard of a `paste` event hold the marker of the editor's last copy? */
export const holdsCopy = (store: EditorStore, data: Pick<DataTransfer, 'getData'> | null) => {
  const token = store.getState().copied?.token;
  return !!token && data?.getData(LAYERS_TYPE) === token;
};
