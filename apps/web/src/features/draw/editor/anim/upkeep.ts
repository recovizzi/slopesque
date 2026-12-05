// What the model asks the editor to render after a step (design.md § 9, add-draw-app 4.6), done here so that no
// action has to think of it: a cell of 32 stamps or more is flattened (`cellsToFlatten` → its picture rendered →
// `applyFlatten`), and an animation down to one frame (from two or more) becomes still (`stillNeeds` → the cells
// rendered → `toStill`). Their result replaces the present without a step of its own (`settle`): the undo of the
// step that caused them undoes them too. Only after a forward step (nothing to redo): an undo never flattens again.
import { useEffect } from 'react';
import {
  applyFlatten,
  cellsToFlatten,
  stillNeeds,
  toStill,
  type DrawDocument,
  type FramesLayer,
  type Id,
  type RenderedAsset,
} from '@slopesque/draw';
import { blobId } from '../../../../lib/blob-id';
import type { RenderedPicture } from '../engine/types';
import { useEditorStore } from '../store/context';
import type { EditorStore } from '../store/store';
import { rootDoc } from '../store/levels';

/** A rendered cell kept in the editor's blobs, as the document's asset. */
async function keep(store: EditorStore, r: RenderedPicture): Promise<RenderedAsset> {
  const id = await blobId(r.blob);
  store.getState().addBlobs(new Map([[id, r.blob]]));
  return { id, meta: { mime: r.blob.type || 'image/png', w: r.w, h: r.h, bytes: r.blob.size } };
}

/** The cells of 32 stamps or more flattened in the present. */
async function flatten(store: EditorStore, doc: DrawDocument) {
  const renderer = store.getState().renderer;
  const targets = cellsToFlatten(doc);
  if (!renderer || !targets.length) return;
  const done: { t: (typeof targets)[number]; asset: RenderedAsset }[] = [];
  for (const t of targets) {
    const layer = doc.layers.find((l): l is FramesLayer => l.id === t.layer && l.kind === 'frames');
    if (!layer) continue;
    done.push({ t, asset: await keep(store, await renderer.cell(doc, store.getState().blobs, layer, t.cell)) });
  }
  const s = store.getState();
  s.settle(done.reduce((d, x) => applyFlatten(d, x.t, x.asset), rootDoc(s)));
}

/** An animation of one frame made still in the present. */
async function makeStill(store: EditorStore, doc: DrawDocument) {
  const renderer = store.getState().renderer;
  const needs = stillNeeds(doc);
  const frame = doc.timeline?.frames[0]?.id;
  if (!renderer || !needs || !frame) return;
  const rendered: Record<Id, RenderedAsset> = {};
  for (const id of needs) {
    const layer = doc.layers.find((l): l is FramesLayer => l.id === id && l.kind === 'frames');
    const cell = layer?.cells[frame];
    if (layer && cell) rendered[id] = await keep(store, await renderer.cell(doc, store.getState().blobs, layer, cell));
  }
  const s = store.getState();
  s.settle(toStill(rootDoc(s), rendered));
}

/** Watches the editor's steps (one job at a time; a step made meanwhile is looked at once the job ends). */
export function watchUpkeep(store: EditorStore): () => void {
  let busy = false;
  let again = false;
  let seen = rootDoc(store.getState());
  const look = async (): Promise<void> => {
    if (busy) return void (again = true);
    const h = store.getState().history;
    const prev = seen;
    seen = h.present.doc;
    if (h.future.length || prev === h.present.doc) return;
    busy = true;
    try {
      const doc = h.present.doc;
      const wasMany = (prev.timeline?.frames.length ?? 0) > 1;
      if (wasMany && doc.timeline?.frames.length === 1) await makeStill(store, doc);
      else await flatten(store, doc);
    } catch {
      // a picture that can't be rendered: the cell stays as it is (still drawn by its stamps)
    } finally {
      busy = false;
    }
    if (again) {
      again = false;
      return look();
    }
  };
  return store.subscribe((next, prev) => {
    if (next.history !== prev.history) void look();
  });
}

export function useAnimUpkeep() {
  const store = useEditorStore();
  useEffect(() => watchUpkeep(store), [store]);
}
